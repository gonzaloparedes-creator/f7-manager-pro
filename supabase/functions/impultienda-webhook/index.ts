import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkAuth, deliveryIdFor, isTestEvent, parseEvent, type Purchase } from "../_shared/impultienda.ts";

// Recibe los avisos de Impultienda (checkout f7manager.impultienda.ar) y los aplica. Los dos
// webhooks (ventas y suscripciones) apuntan a esta misma URL:
//   order.approved               → primer pago: renueva la empresa del comprador o crea su link
//                                  de alta pagada (impultienda_record_purchase)
//   subscription.activated       → respaldo del anterior, solo si order.approved no llegó
//   subscription.renewed         → extiende el plan con otro recibo (impultienda_record_renewal)
//   subscription.payment_failed /
//   subscription.canceled /
//   order.refunded / chargeback  → cambia el estado (impultienda_set_status)
//
// Seguridad: sin firma válida (o token) no se toca nada. Las claves van en los secrets de la
// función, nunca en el código:
//   IMPULTIENDA_WEBHOOK_SECRETS  claves de firma de los dos webhooks, separadas por coma
//   IMPULTIENDA_WEBHOOK_TOKEN    opcional: token fijo del endpoint (header x-impultienda-token)
// Cada aviso se guarda entero en impultienda_events (idempotencia por id de entrega).
// Respuestas: 2xx = recibido (no reintenta); 401 = firma mala; 5xx = falla nuestra (ventas
// reintenta ~32 h; suscripciones solo 3 veces en segundos → queda el aviso con su error).

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type SubRow = { sub_key: string; currency: string | null; order_number: number | null; buyer_phone: string | null; buyer_country: string | null; buyer_name: string | null };

// La suscripción ya guardada: por su id de Impultienda o, si la compra entró por el pedido
// ('order:' + order_id), por ese pedido.
async function findSub(admin: SupabaseClient, subKey: string, orderId?: string): Promise<SubRow | null> {
  const cols = "sub_key, currency, order_number, buyer_phone, buyer_country, buyer_name";
  if (subKey) {
    const { data } = await admin.from("impultienda_subscriptions").select(cols).eq("sub_key", subKey).maybeSingle();
    if (data) return data as SubRow;
  }
  if (orderId) {
    const { data } = await admin.from("impultienda_subscriptions").select(cols).eq("order_id", orderId).maybeSingle();
    if (data) return data as SubRow;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const rawBody = await req.text();
  const auth = await checkAuth({
    secrets: (Deno.env.get("IMPULTIENDA_WEBHOOK_SECRETS") ?? "").split(","),
    token: Deno.env.get("IMPULTIENDA_WEBHOOK_TOKEN"),
    headerToken: req.headers.get("x-impultienda-token"),
    timestamp: req.headers.get("x-impultienda-timestamp"),
    signature: req.headers.get("x-impultienda-signature"),
    rawBody,
  });
  if (auth === "not_configured") return json({ error: "not_configured" }, 503);
  if (auth !== "ok") return json({ error: auth }, 401);

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, reason: "invalid_json" }, 400);
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const deliveryId = deliveryIdFor(payload, req.headers.get("x-impultienda-webhook-id"))
    ?? `sha:${(await sha256Hex(rawBody)).slice(0, 40)}`;
  const event = String(payload.event ?? payload.type ?? req.headers.get("x-impultienda-event") ?? "desconocido").slice(0, 80);
  const isTest = isTestEvent(payload);
  const action = parseEvent(payload);
  const subKey = action.kind === "purchase" || action.kind === "activated"
    ? action.purchase.sub_key
    : "sub_key" in action ? action.sub_key : null;

  // Idempotencia: los reintentos traen el mismo id. Si ya se procesó, listo.
  const { data: existing } = await admin
    .from("impultienda_events")
    .select("processed_at")
    .eq("delivery_id", deliveryId)
    .maybeSingle();
  if (existing?.processed_at) return json({ ok: true, duplicate: true });
  if (!existing) {
    const { error: insErr } = await admin.from("impultienda_events").insert({
      delivery_id: deliveryId,
      event,
      is_test: isTest,
      sub_key: subKey,
      payload,
    });
    if (insErr && insErr.code !== "23505") return json({ error: "store_failed" }, 500);
  }

  const finish = async (result: string, error: string | null = null, status = 200) => {
    await admin
      .from("impultienda_events")
      .update({ processed_at: error ? null : new Date().toISOString(), result, error })
      .eq("delivery_id", deliveryId);
    return json(error ? { ok: false, error } : { ok: true, result }, status);
  };

  // Simulacro del botón «Probar»: se guarda para verlo, sin efectos.
  if (isTest) return finish(`test:${action.kind}${action.kind === "ignore" ? `:${action.reason}` : ""}`);

  const recordPurchase = async (p: Purchase) => {
    const rpc = await admin.rpc("impultienda_record_purchase", { _p: { ...p, event } });
    if (rpc.error) return finish("error", rpc.error.message.slice(0, 500), 500);
    return finish((rpc.data as { result?: string } | null)?.result ?? "ok");
  };

  try {
    if (action.kind === "ignore") return finish(`ignored:${action.reason}`);

    if (action.kind === "purchase") {
      const found = await findSub(admin, action.purchase.sub_key, action.purchase.order_id);
      if (found) {
        // Ya entró por subscription.activated: se completan los datos que ese aviso no trae
        // (nº de pedido para /activar, teléfono, país). No se cobra dos veces.
        const p = action.purchase;
        const patch: Record<string, unknown> = {};
        if (found.order_number == null && p.order_number != null) patch.order_number = p.order_number;
        if (!found.buyer_phone && p.buyer_phone) patch.buyer_phone = p.buyer_phone;
        if (!found.buyer_country && p.buyer_country) patch.buyer_country = p.buyer_country;
        if (!found.buyer_name && p.buyer_name) patch.buyer_name = p.buyer_name;
        if (Object.keys(patch).length) {
          await admin.from("impultienda_subscriptions").update(patch).eq("sub_key", found.sub_key);
        }
        return finish(Object.keys(patch).length ? "duplicate_completed" : "duplicate");
      }
      return recordPurchase(action.purchase);
    }

    if (action.kind === "activated") {
      // Impultienda manda order.approved y subscription.activated casi juntos: se le da unos
      // segundos al primero, que trae más datos. Si no llegó, el alta entra por acá.
      let found = await findSub(admin, action.purchase.sub_key, action.purchase.order_id);
      if (!found) {
        await new Promise((r) => setTimeout(r, 4000));
        found = await findSub(admin, action.purchase.sub_key, action.purchase.order_id);
      }
      if (found) return finish("already_recorded");
      return recordPurchase(action.purchase);
    }

    const found = await findSub(admin, action.sub_key, action.order_id);
    if (!found) return finish("unknown_subscription", "No se encontró la suscripción de este aviso");

    let rpc: { data: unknown; error: { message: string } | null };
    if (action.kind === "renewal") {
      // El aviso trae el monto en la moneda de la tienda (US$); quien paga en Gs. renueva por
      // lo mismo que pagó la primera vez, así que solo se usa si coincide la moneda.
      const sameCurrency = action.currency && action.currency === found.currency;
      rpc = await admin.rpc("impultienda_record_renewal", {
        _p: {
          sub_key: found.sub_key,
          paid_on: action.paid_on,
          amount: sameCurrency ? action.amount : null,
          currency: sameCurrency ? action.currency : null,
          event,
        },
      });
    } else {
      rpc = await admin.rpc("impultienda_set_status", { _sub_key: found.sub_key, _status: action.status, _event: event });
    }

    if (rpc.error) return finish("error", rpc.error.message.slice(0, 500), 500);
    const result = (rpc.data as { result?: string } | null)?.result ?? "ok";
    if (result === "no_company") return finish(result, "La suscripción no tiene empresa ni link de alta");
    return finish(result);
  } catch (e) {
    return finish("error", (e instanceof Error ? e.message : String(e)).slice(0, 500), 500);
  }
});
