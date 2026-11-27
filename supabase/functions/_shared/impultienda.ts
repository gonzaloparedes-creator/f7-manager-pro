// Lógica pura del webhook de Impultienda (sin Supabase ni red), compartida por la función
// `impultienda-webhook` y sus pruebas (src/lib/impultiendaWebhook.test.ts).
//
// Formato documentado en https://impultienda.ar/docs/webhooks (webhooks de ventas):
//   headers X-Impultienda-Timestamp (epoch s) y X-Impultienda-Signature = HMAC-SHA256 hex de
//   "{timestamp}.{cuerpo crudo}"; payload { id, event, created_at, data: { order_id,
//   order_number, status, customer, items[], total, currency, buyer_total, buyer_currency,
//   buyer_country, subscription_id, is_post_purchase, ... } }.
// «Webhook de suscripciones», https://impultienda.ar/docs/webhook-suscripciones:
//   header X-Impultienda-Signature = HMAC-SHA256 hex del cuerpo crudo (sin timestamp), con la
//   clave propia de ese webhook; payload { event, sent_at, test?, data: { subscription_id,
//   processor_subscription_id, store_id, product_id, product_name, order_id, customer_email,
//   customer_name, status, amount (moneda de la tienda), currency, billing_interval,
//   billing_interval_count, current_period_end } }; eventos subscription.activated | renewed |
//   payment_failed | canceled. Reintenta solo 3 veces en segundos: por eso cada aviso queda
//   guardado entero en impultienda_events (y los que fallan se ven en /superadmin/impultienda).

export const SIGNATURE_TOLERANCE_SECONDS = 300;

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type AuthCheck = "ok" | "stale" | "bad_signature" | "not_configured";

// Acepta la firma con cualquiera de las claves (el endpoint de ventas y el de suscripciones
// pueden tener claves distintas) o el token fijo del endpoint, si se configuró.
export async function checkAuth(opts: {
  secrets: string[];
  token?: string | null;
  headerToken?: string | null;
  timestamp?: string | null;
  signature?: string | null;
  rawBody: string;
  nowSeconds?: number;
}): Promise<AuthCheck> {
  const secrets = opts.secrets.map((s) => s.trim()).filter(Boolean);
  const token = opts.token?.trim();
  if (!secrets.length && !token) return "not_configured";

  if (token && opts.headerToken && timingSafeEqual(opts.headerToken.trim(), token)) return "ok";

  const ts = (opts.timestamp ?? "").trim();
  const sig = (opts.signature ?? "").trim().toLowerCase();
  if (!secrets.length || !sig) return "bad_signature";

  // Webhook de ventas: firma "timestamp.cuerpo" y el timestamp tiene que ser reciente.
  // Webhook de suscripciones: no manda timestamp y firma solo el cuerpo.
  let message = opts.rawBody;
  if (ts) {
    const now = opts.nowSeconds ?? Date.now() / 1000;
    if (!/^\d+$/.test(ts) || Math.abs(now - Number(ts)) > SIGNATURE_TOLERANCE_SECONDS) return "stale";
    message = `${ts}.${opts.rawBody}`;
  }

  for (const secret of secrets) {
    const expected = await hmacSha256Hex(secret, message);
    if (timingSafeEqual(sig, expected)) return "ok";
  }
  return "bad_signature";
}

// ---------- Lectura de los avisos ----------

type Json = Record<string, unknown>;

export type Purchase = {
  sub_key: string;
  order_id: string;
  order_number: number | null;
  product_id: string;
  buyer_email: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_country: string;
  amount: number;
  currency: "PYG" | "USD";
  paid_on: string;
};

export type SubStatus = "payment_failed" | "canceled" | "refunded" | "chargeback";

// order_id acompaña a los avisos de suscripción: si la compra quedó guardada por el pedido
// ('order:' + order_id, cuando order.approved no traía subscription_id), se la encuentra igual.
export type Action =
  | { kind: "purchase"; purchase: Purchase }
  // subscription.activated: respaldo por si order.approved no llegó (sin teléfono ni nº de pedido).
  | { kind: "activated"; purchase: Purchase }
  | {
      kind: "renewal";
      sub_key: string;
      order_id: string;
      paid_on: string;
      amount: number | null;
      currency: "PYG" | "USD" | null;
    }
  | { kind: "status"; sub_key: string; order_id?: string; status: SubStatus }
  | { kind: "ignore"; reason: string };

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

// Fecha (AAAA-MM-DD) en Asunción de un instante ISO; si no se puede leer, hoy.
export function dateInAsuncion(iso?: string | null, now: Date = new Date()): string {
  const d = iso ? new Date(iso) : now;
  const valid = Number.isNaN(d.getTime()) ? now : d;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(valid);
}

export function isTestEvent(payload: Json): boolean {
  const data = isObj(payload.data) ? payload.data : {};
  return payload.test === true || data.test === true || str(data.order_id).toUpperCase().startsWith("TEST-");
}

export function subKeyFromOrder(data: Json): string {
  const sid = str(data.subscription_id);
  if (sid) return sid;
  const oid = str(data.order_id);
  return oid ? `order:${oid}` : "";
}

// Lo que se cobró, en una moneda que F7 registra: guaraníes si el comprador pagó en Gs.,
// si no dólares (la moneda de la tienda).
export function chargedAmount(data: Json): { amount: number; currency: "PYG" | "USD" } | null {
  const buyerCurrency = str(data.buyer_currency).toUpperCase();
  const currency = str(data.currency).toUpperCase();
  const buyerTotal = num(data.buyer_total);
  const total = num(data.total);
  if (buyerCurrency === "PYG" && buyerTotal && buyerTotal > 0) return { amount: Math.round(buyerTotal), currency: "PYG" };
  if (currency === "PYG" && total && total > 0) return { amount: Math.round(total), currency: "PYG" };
  if (currency === "USD" && total && total > 0) return { amount: Math.round(total * 100) / 100, currency: "USD" };
  if (buyerCurrency === "USD" && buyerTotal && buyerTotal > 0) {
    return { amount: Math.round(buyerTotal * 100) / 100, currency: "USD" };
  }
  return null;
}

function parseOrderApproved(data: Json, createdAt: string): Action {
  if (data.is_post_purchase === true) return { kind: "ignore", reason: "post_purchase" };
  const items = Array.isArray(data.items) ? data.items.filter(isObj) : [];
  const main = items.find((i) => str(i.type) === "main") ?? items[0];
  const productId = main ? str(main.product_id) : "";
  if (!productId) return { kind: "ignore", reason: "no_product" };
  const customer = isObj(data.customer) ? data.customer : {};
  const email = str(customer.email).toLowerCase();
  if (!email) return { kind: "ignore", reason: "no_email" };
  const sub_key = subKeyFromOrder(data);
  if (!sub_key) return { kind: "ignore", reason: "no_order_id" };
  const charged = chargedAmount(data);
  if (!charged) return { kind: "ignore", reason: "no_amount" };
  const name = [str(customer.name), str(customer.last_name)].filter(Boolean).join(" ");
  return {
    kind: "purchase",
    purchase: {
      sub_key,
      order_id: str(data.order_id),
      order_number: num(data.order_number),
      product_id: productId,
      buyer_email: email,
      buyer_name: name,
      buyer_phone: str(customer.phone),
      buyer_country: str(data.buyer_country).toUpperCase(),
      amount: charged.amount,
      currency: charged.currency,
      paid_on: dateInAsuncion(str(data.order_created_at) || createdAt),
    },
  };
}

// Clasifica un aviso del webhook de suscripciones por su nombre (y, si no alcanza, por el
// estado que trae). Devuelve null si no se reconoce.
export function classifySubscriptionEvent(event: string, status: string): "renewal" | "created" | SubStatus | null {
  const e = event.toLowerCase();
  const s = status.toLowerCase();
  const has = (...words: string[]) => words.some((w) => e.includes(w));
  if (has("fail", "past_due", "unpaid", "declin", "rechaz")) return "payment_failed";
  if (has("cancel", "ended", "expired", "terminat", "deleted", "baja")) return "canceled";
  if (has("refund", "reembol")) return "refunded";
  if (has("chargeback", "dispute", "contracargo")) return "chargeback";
  if (has("renew", "renov", "payment_succeeded", "paid", "charged", "invoice", "cobr")) return "renewal";
  if (has("created", "activated", "started", "alta", "new")) return "created";
  if (["canceled", "cancelled", "ended", "expired"].includes(s)) return "canceled";
  if (["past_due", "unpaid", "payment_failed", "failed"].includes(s)) return "payment_failed";
  return null;
}

function parseSubscriptionEvent(event: string, data: Json, createdAt: string): Action {
  const nested = isObj(data.subscription) ? data.subscription : {};
  const sub_key = str(data.subscription_id) || str(nested.id) || str(data.id);
  if (!sub_key) return { kind: "ignore", reason: "no_subscription_id" };
  const order_id = str(data.order_id);
  const status = str(data.status) || str(nested.status);
  const kind = classifySubscriptionEvent(event, status);
  if (!kind) return { kind: "ignore", reason: `unknown_event:${event}` };
  const amount = num(data.amount) ?? num(data.price) ?? num(data.total) ?? num(nested.amount);
  const cur = (str(data.currency) || str(nested.currency)).toUpperCase();
  const currency = cur === "PYG" || cur === "USD" ? cur : null;
  const paidAt = str(data.paid_at) || str(data.charged_at) || str(data.renewed_at) || createdAt;
  const hasAmount = Boolean(currency && amount && amount > 0);

  if (kind === "created") {
    const productId = str(data.product_id);
    const email = str(data.customer_email).toLowerCase();
    if (!productId || !email || !hasAmount) return { kind: "ignore", reason: "activated_incomplete" };
    return {
      kind: "activated",
      purchase: {
        sub_key,
        order_id,
        order_number: null,
        product_id: productId,
        buyer_email: email,
        buyer_name: str(data.customer_name),
        buyer_phone: "",
        buyer_country: "",
        amount: currency === "PYG" ? Math.round(amount!) : Math.round(amount! * 100) / 100,
        currency: currency!,
        paid_on: dateInAsuncion(paidAt),
      },
    };
  }
  if (kind === "renewal") {
    return {
      kind: "renewal",
      sub_key,
      order_id,
      paid_on: dateInAsuncion(paidAt),
      amount: hasAmount ? amount : null,
      currency: hasAmount ? currency : null,
    };
  }
  return order_id ? { kind: "status", sub_key, order_id, status: kind } : { kind: "status", sub_key, status: kind };
}

// Id para no aplicar dos veces el mismo aviso. Los de ventas traen su id; los de suscripciones
// no: se arma con el evento, la suscripción y el fin del período (una renovación = un período).
export function deliveryIdFor(payload: Json, headerId?: string | null): string | null {
  const own = str(payload.id) || str(headerId);
  if (own) return own.slice(0, 120);
  if (payload.test === true) return null;
  const data = isObj(payload.data) ? payload.data : {};
  const event = str(payload.event);
  const sid = str(data.subscription_id);
  if (!event || !sid) return null;
  return `${event}:${sid}:${str(data.current_period_end) || str(payload.sent_at)}`.slice(0, 120);
}

export function parseEvent(payload: unknown): Action {
  if (!isObj(payload)) return { kind: "ignore", reason: "not_an_object" };
  const event = str(payload.event) || str(payload.type);
  const data = isObj(payload.data) ? payload.data : {};
  const createdAt = str(payload.created_at) || str(payload.sent_at);

  switch (event) {
    case "order.approved":
      return parseOrderApproved(data, createdAt);
    case "order.refunded":
    case "order.chargeback": {
      if (data.is_post_purchase === true) return { kind: "ignore", reason: "post_purchase" };
      const sub_key = subKeyFromOrder(data);
      if (!sub_key) return { kind: "ignore", reason: "no_order_id" };
      const status = event === "order.refunded" ? "refunded" : "chargeback";
      const order_id = str(data.order_id);
      return order_id ? { kind: "status", sub_key, order_id, status } : { kind: "status", sub_key, status };
    }
  }
  if (event.toLowerCase().includes("subscription") || event.toLowerCase().startsWith("suscrip")) {
    return parseSubscriptionEvent(event, data, createdAt);
  }
  return { kind: "ignore", reason: event ? `event:${event}` : "no_event" };
}
