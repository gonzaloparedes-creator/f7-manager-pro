import { describe, expect, it } from "vitest";
import {
  checkAuth,
  chargedAmount,
  classifySubscriptionEvent,
  dateInAsuncion,
  deliveryIdFor,
  hmacSha256Hex,
  isTestEvent,
  parseEvent,
} from "../../supabase/functions/_shared/impultienda";

// Ejemplo de https://impultienda.ar/docs/webhooks, adaptado a un plan de F7.
const approved = (over: Record<string, unknown> = {}) => ({
  id: "3f6a1c9e-8d21-4d5b-b1a4-92d3f0a7c001",
  event: "order.approved",
  created_at: "2026-11-27T14:22:05.310Z",
  data: {
    order_id: "d320394e-0ebd-4e77-9002-0680aba42f0e",
    order_number: 4821,
    status: "approved",
    customer: { email: "Taller@Email.com ", name: "Juan", last_name: "Pérez", phone: "+595981000000", tax_id: null },
    items: [{ product_id: "e4abf44f-16fc-4817-9f05-1db4b9ef9f01", name: "Plan Pro", price: 15, quantity: 1, type: "main" }],
    total: 15,
    subtotal: 15,
    currency: "USD",
    buyer_total: 95000,
    buyer_currency: "PYG",
    buyer_country: "py",
    payment_method: "whop",
    subscription_id: "sub-123",
    is_post_purchase: false,
    parent_order_id: null,
    order_created_at: "2026-11-27T02:10:00.000Z",
    ...over,
  },
});

describe("firma del webhook de Impultienda", () => {
  const body = JSON.stringify(approved());
  const ts = "1764253325";
  const now = 1764253325 + 10;

  it("acepta la firma HMAC-SHA256 hex de «timestamp.cuerpo»", async () => {
    const sig = await hmacSha256Hex("clave", `${ts}.${body}`);
    expect(await checkAuth({ secrets: ["clave"], timestamp: ts, signature: sig, rawBody: body, nowSeconds: now })).toBe("ok");
  });

  it("prueba con cada clave configurada (ventas y suscripciones)", async () => {
    const sig = await hmacSha256Hex("segunda", `${ts}.${body}`);
    expect(
      await checkAuth({ secrets: ["primera", " segunda "], timestamp: ts, signature: sig, rawBody: body, nowSeconds: now }),
    ).toBe("ok");
  });

  it("rechaza un cuerpo modificado, una clave equivocada y un timestamp viejo", async () => {
    const sig = await hmacSha256Hex("clave", `${ts}.${body}`);
    expect(await checkAuth({ secrets: ["clave"], timestamp: ts, signature: sig, rawBody: body + " ", nowSeconds: now })).toBe(
      "bad_signature",
    );
    expect(await checkAuth({ secrets: ["otra"], timestamp: ts, signature: sig, rawBody: body, nowSeconds: now })).toBe(
      "bad_signature",
    );
    expect(await checkAuth({ secrets: ["clave"], timestamp: ts, signature: sig, rawBody: body, nowSeconds: now + 400 })).toBe(
      "stale",
    );
  });

  it("webhook de suscripciones: sin timestamp, la firma es solo del cuerpo", async () => {
    const sig = await hmacSha256Hex("clave-subs", body);
    expect(await checkAuth({ secrets: ["clave-ventas", "clave-subs"], signature: sig, rawBody: body })).toBe("ok");
    expect(await checkAuth({ secrets: ["clave-subs"], signature: sig, rawBody: body + " " })).toBe("bad_signature");
    expect(await checkAuth({ secrets: ["clave-subs"], signature: "", rawBody: body })).toBe("bad_signature");
  });

  it("acepta el token fijo del endpoint y avisa si no hay nada configurado", async () => {
    expect(await checkAuth({ secrets: [], token: "tok", headerToken: "tok", rawBody: body })).toBe("ok");
    expect(await checkAuth({ secrets: [], token: "tok", headerToken: "mal", rawBody: body })).toBe("bad_signature");
    expect(await checkAuth({ secrets: [""], token: "", rawBody: body })).toBe("not_configured");
  });
});

describe("lectura de los avisos", () => {
  it("order.approved de un paraguayo: plan, guaraníes cobrados y datos del comprador", () => {
    const a = parseEvent(approved());
    expect(a.kind).toBe("purchase");
    if (a.kind !== "purchase") return;
    expect(a.purchase).toMatchObject({
      sub_key: "sub-123",
      order_number: 4821,
      product_id: "e4abf44f-16fc-4817-9f05-1db4b9ef9f01",
      buyer_email: "taller@email.com",
      buyer_name: "Juan Pérez",
      buyer_phone: "+595981000000",
      buyer_country: "PY",
      amount: 95000,
      currency: "PYG",
      paid_on: "2026-11-26", // 02:10 UTC = 23:10 del 26 en Asunción
    });
  });

  it("fuera de Paraguay se registra en dólares", () => {
    expect(chargedAmount({ total: 15, currency: "USD", buyer_total: 15, buyer_currency: "USD" })).toEqual({
      amount: 15,
      currency: "USD",
    });
    // Moneda local que F7 no registra (por ejemplo pesos): queda en dólares, la moneda de la tienda.
    expect(chargedAmount({ total: 15, currency: "USD", buyer_total: 20000, buyer_currency: "ARS" })).toEqual({
      amount: 15,
      currency: "USD",
    });
  });

  it("sin subscription_id usa el pedido como clave", () => {
    const a = parseEvent(approved({ subscription_id: null }));
    expect(a.kind === "purchase" && a.purchase.sub_key).toBe("order:d320394e-0ebd-4e77-9002-0680aba42f0e");
  });

  it("ignora los upsells post-compra y otros eventos de ventas", () => {
    expect(parseEvent(approved({ is_post_purchase: true }))).toEqual({ kind: "ignore", reason: "post_purchase" });
    expect(parseEvent({ ...approved(), event: "order.created" })).toEqual({ kind: "ignore", reason: "event:order.created" });
    expect(parseEvent("x")).toEqual({ kind: "ignore", reason: "not_an_object" });
  });

  it("reembolso y contracargo cambian el estado de la suscripción", () => {
    const order_id = "d320394e-0ebd-4e77-9002-0680aba42f0e";
    expect(parseEvent({ ...approved(), event: "order.refunded" })).toEqual({
      kind: "status",
      sub_key: "sub-123",
      order_id,
      status: "refunded",
    });
    expect(parseEvent({ ...approved(), event: "order.chargeback" })).toEqual({
      kind: "status",
      sub_key: "sub-123",
      order_id,
      status: "chargeback",
    });
  });

  it("reconoce los simulacros del botón Probar", () => {
    expect(isTestEvent({ test: true, data: {} })).toBe(true);
    expect(isTestEvent({ data: { order_id: "TEST-abc" } })).toBe(true);
    expect(isTestEvent(approved())).toBe(false);
  });
});

describe("webhook de suscripciones (lectura tolerante)", () => {
  it("clasifica por el nombre del evento", () => {
    expect(classifySubscriptionEvent("subscription.renewed", "")).toBe("renewal");
    expect(classifySubscriptionEvent("subscription.payment_succeeded", "")).toBe("renewal");
    expect(classifySubscriptionEvent("subscription.payment_failed", "")).toBe("payment_failed");
    expect(classifySubscriptionEvent("subscription.canceled", "")).toBe("canceled");
    expect(classifySubscriptionEvent("subscription.cancelled", "")).toBe("canceled");
    expect(classifySubscriptionEvent("subscription.created", "")).toBe("created");
    expect(classifySubscriptionEvent("subscription.updated", "canceled")).toBe("canceled");
    expect(classifySubscriptionEvent("subscription.updated", "active")).toBeNull();
  });

  it("una renovación toma la suscripción, la fecha y el monto si la moneda es Gs. o US$", () => {
    expect(
      parseEvent({
        event: "subscription.renewed",
        created_at: "2026-12-27T12:00:00Z",
        data: { subscription_id: "sub-123", amount: 95000, currency: "PYG" },
      }),
    ).toEqual({ kind: "renewal", sub_key: "sub-123", order_id: "", paid_on: "2026-12-27", amount: 95000, currency: "PYG" });

    expect(
      parseEvent({
        event: "subscription.renewed",
        created_at: "2026-12-27T12:00:00Z",
        data: { subscription: { id: "sub-9", amount: 100, currency: "EUR" } },
      }),
    ).toEqual({ kind: "renewal", sub_key: "sub-9", order_id: "", paid_on: "2026-12-27", amount: null, currency: null });
  });

  it("un alta sin producto, email o monto no hace nada; sin id tampoco", () => {
    expect(parseEvent({ event: "subscription.created", data: { subscription_id: "s" } })).toEqual({
      kind: "ignore",
      reason: "activated_incomplete",
    });
    expect(parseEvent({ event: "subscription.renewed", data: {} })).toEqual({ kind: "ignore", reason: "no_subscription_id" });
  });

  it("baja y cobro fallido", () => {
    expect(parseEvent({ event: "subscription.canceled", data: { id: "s1" } })).toEqual({
      kind: "status",
      sub_key: "s1",
      status: "canceled",
    });
    expect(parseEvent({ event: "subscription.payment_failed", data: { subscription_id: "s1" } })).toEqual({
      kind: "status",
      sub_key: "s1",
      status: "payment_failed",
    });
  });

  it("dateInAsuncion cae a hoy si la fecha no se puede leer", () => {
    const now = new Date("2026-11-27T15:00:00Z");
    expect(dateInAsuncion("no-es-fecha", now)).toBe("2026-11-27");
    expect(dateInAsuncion(null, now)).toBe("2026-11-27");
  });
});

// Ejemplo de https://impultienda.ar/docs/webhook-suscripciones, adaptado a un plan de F7.
const subEvent = (event: string, over: Record<string, unknown> = {}) => ({
  event,
  sent_at: "2026-12-27T13:37:18.120Z",
  data: {
    subscription_id: "31250213-9af9-4d39-a469-e0fdb0a3a6fb",
    processor_subscription_id: "mem_123",
    store_id: "68f279bb-a746-4497-9104-a81433bc27eb",
    product_id: "e4abf44f-16fc-4817-9f05-1db4b9ef9f01",
    product_name: "F7 Manager Pro · Plan Pro · Mensual",
    order_id: "d320394e-0ebd-4e77-9002-0680aba42f0e",
    customer_email: "Comprador@Email.com",
    customer_name: "Juan Pérez",
    status: "active",
    amount: 15,
    currency: "USD",
    billing_interval: "month",
    billing_interval_count: 1,
    current_period_end: "2027-01-27T13:37:17.000Z",
    ...over,
  },
});

describe("webhook de suscripciones (formato documentado)", () => {
  it("subscription.activated queda de respaldo del alta, con la suscripción y el pedido", () => {
    expect(parseEvent(subEvent("subscription.activated"))).toEqual({
      kind: "activated",
      purchase: {
        sub_key: "31250213-9af9-4d39-a469-e0fdb0a3a6fb",
        order_id: "d320394e-0ebd-4e77-9002-0680aba42f0e",
        order_number: null,
        product_id: "e4abf44f-16fc-4817-9f05-1db4b9ef9f01",
        buyer_email: "comprador@email.com",
        buyer_name: "Juan Pérez",
        buyer_phone: "",
        buyer_country: "",
        amount: 15,
        currency: "USD",
        paid_on: "2026-12-27",
      },
    });
  });

  it("renovación, cobro fallido y baja llevan la suscripción y el pedido", () => {
    expect(parseEvent(subEvent("subscription.renewed"))).toEqual({
      kind: "renewal",
      sub_key: "31250213-9af9-4d39-a469-e0fdb0a3a6fb",
      order_id: "d320394e-0ebd-4e77-9002-0680aba42f0e",
      paid_on: "2026-12-27",
      amount: 15,
      currency: "USD",
    });
    expect(parseEvent(subEvent("subscription.payment_failed", { status: "past_due" }))).toMatchObject({
      kind: "status",
      status: "payment_failed",
      order_id: "d320394e-0ebd-4e77-9002-0680aba42f0e",
    });
    expect(parseEvent(subEvent("subscription.canceled", { status: "canceled" }))).toMatchObject({
      kind: "status",
      status: "canceled",
    });
  });

  it("id de entrega: el propio si viene; si no, evento + suscripción + fin del período", () => {
    expect(deliveryIdFor(approved())).toBe("3f6a1c9e-8d21-4d5b-b1a4-92d3f0a7c001");
    expect(deliveryIdFor(subEvent("subscription.renewed"))).toBe(
      "subscription.renewed:31250213-9af9-4d39-a469-e0fdb0a3a6fb:2027-01-27T13:37:17.000Z",
    );
    // La renovación siguiente es otro período → otro id.
    expect(deliveryIdFor(subEvent("subscription.renewed", { current_period_end: "2027-02-27T13:37:17.000Z" }))).not.toBe(
      deliveryIdFor(subEvent("subscription.renewed")),
    );
    // Las pruebas del panel no se deduplican entre sí (se usa el hash del cuerpo).
    expect(deliveryIdFor({ ...subEvent("subscription.renewed"), test: true })).toBeNull();
  });
});
