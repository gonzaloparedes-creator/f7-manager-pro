import { describe, expect, it } from "vitest";
import { checkoutUrl, IMPULTIENDA_CHECKOUT_BASE } from "@/lib/impultienda";
import { PRICING, type Cycle, type PlanType } from "@/lib/plans";

describe("links al checkout de Impultienda", () => {
  it("hay un link por cada plan y ciclo (los embudos de f7manager.impultienda.ar)", () => {
    for (const plan of Object.keys(PRICING) as PlanType[]) {
      for (const cycle of Object.keys(PRICING[plan]) as Cycle[]) {
        expect(checkoutUrl(plan, cycle)).toBe(`${IMPULTIENDA_CHECKOUT_BASE}${plan}-${cycle}`);
      }
    }
  });

  it("le pasa al checkout las UTM y el fbclid del anuncio, y nada más", () => {
    const url = new URL(
      checkoutUrl("pro", "anual", "?utm_source=facebook&utm_campaign=bf&fbclid=IwAR0abc&g=1&email=x@y.com"),
    );
    expect(url.pathname).toBe("/o/pro-anual");
    expect(url.searchParams.get("utm_source")).toBe("facebook");
    expect(url.searchParams.get("utm_campaign")).toBe("bf");
    expect(url.searchParams.get("fbclid")).toBe("IwAR0abc");
    expect(url.searchParams.has("g")).toBe(false);
    expect(url.searchParams.has("email")).toBe(false);
  });
});
