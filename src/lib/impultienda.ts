import type { Cycle, PlanType } from "@/lib/plans";

// Checkout de Impultienda (cobro con tarjeta y débito automático por Impul Pay).
// Un embudo por plan y ciclo: checkout.f7manager.com/o/<plan>-<ciclo> (subdominio propio
// conectado a Impultienda; f7manager.impultienda.ar sigue sirviendo lo mismo en paralelo).
// Paraguay paga en guaraníes (precio fijo del mercado «Paraguay»); el resto, en dólares.
// Lo que pasa después del pago lo maneja la función impultienda-webhook.
export const IMPULTIENDA_CHECKOUT_BASE = "https://checkout.f7manager.com/o/";

// Parámetros del anuncio que se le pasan al checkout para que la venta quede atribuida.
const FORWARDED_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id", "fbclid"];

export function checkoutUrl(plan: PlanType, cycle: Cycle, currentSearch = ""): string {
  const url = new URL(`${IMPULTIENDA_CHECKOUT_BASE}${plan}-${cycle}`);
  const params = new URLSearchParams(currentSearch);
  for (const key of FORWARDED_PARAMS) {
    const value = params.get(key);
    if (value) url.searchParams.set(key, value.slice(0, 200));
  }
  return url.toString();
}

export function openCheckout(plan: PlanType, cycle: Cycle) {
  const search = typeof window !== "undefined" ? window.location.search : "";
  window.location.assign(checkoutUrl(plan, cycle, search));
}

// Página donde el comprador obtiene su link de alta con el email y el número de pedido.
export const ACTIVATE_PATH = "/activar";
