import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Loader2, MessageCircle, Wrench } from "lucide-react";
import { openUpgradeWhatsApp } from "@/lib/upgrade";
import { PLAN_LABELS, type Cycle, type PlanType } from "@/lib/plans";
import { formatDateISO } from "@/lib/subscriptionReceipt";

// Después de pagar en el checkout de Impultienda, el comprador entra acá con el email que
// usó y el número de pedido (está en la pantalla de gracias y en el mail de compra).
// Si el pago ya llegó, lo mandamos a crear su cuenta con el link de alta pagada
// (/empezar/CODIGO); si ya tenía cuenta, el plan se renovó solo y solo tiene que entrar.

type ClaimStatus = "ready" | "used" | "existing" | "revoked" | "pending";
type ClaimRow = {
  status: ClaimStatus;
  code: string | null;
  plan_type: PlanType | null;
  billing_cycle: Cycle | null;
  plan_expires_at: string | null;
};

const CYCLE_LABEL: Record<Cycle, string> = { mensual: "mensual", semestral: "semestral", anual: "anual" };

export default function Activar() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [order, setOrder] = useState(params.get("pedido") ?? "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ClaimRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Activar tu plan · F7 Manager Pro";
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    const orderNumber = Number(order.replace(/\D/g, ""));
    if (!email.includes("@") || !Number.isInteger(orderNumber) || orderNumber <= 0) {
      setError("Revisá el email y el número de pedido.");
      return;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("claim_impultienda_purchase", {
      _email: email.trim(),
      _order_number: orderNumber,
    });
    setLoading(false);
    if (rpcError) {
      setError("No pudimos revisar tu pago. Probá de nuevo en un momento.");
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as ClaimRow | undefined;
    if (row?.status === "ready" && row.code) {
      navigate(`/empezar/${row.code}?email=${encodeURIComponent(email.trim())}`);
      return;
    }
    setResult(row ?? { status: "pending", code: null, plan_type: null, billing_cycle: null, plan_expires_at: null });
  };

  const planLine =
    result?.plan_type && result.billing_cycle
      ? `Plan ${PLAN_LABELS[result.plan_type]} ${CYCLE_LABEL[result.billing_cycle]}` +
        (result.plan_expires_at ? ` · activo hasta el ${formatDateISO(result.plan_expires_at)}` : "")
      : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Wrench className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Activá tu plan</CardTitle>
          <CardDescription>
            Poné el email con el que pagaste y el número de pedido (lo ves en la pantalla de gracias y en el mail de
            compra).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email con el que pagaste</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order">Número de pedido</Label>
              <Input
                id="order"
                inputMode="numeric"
                placeholder="Ej.: 1024"
                required
                value={order}
                onChange={(e) => setOrder(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Activar mi plan
            </Button>
          </form>

          {result?.status === "pending" && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
              Todavía no vemos ese pago. Si recién pagaste, esperá un minuto y probá de nuevo. Revisá que el email y el
              número de pedido sean los del pago.
            </div>
          )}
          {result?.status === "existing" && (
            <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
              <p className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Listo: tu plan ya está activo en tu cuenta.
              </p>
              {planLine && <p className="mt-1 text-muted-foreground">{planLine}</p>}
              <Button asChild className="mt-3 w-full">
                <Link to="/login">Entrar a mi cuenta</Link>
              </Button>
            </div>
          )}
          {result?.status === "used" && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm">
              Ya creaste tu cuenta con este pago. Entrá con tu email y contraseña.
              <Button asChild className="mt-3 w-full">
                <Link to="/login">Entrar a mi cuenta</Link>
              </Button>
            </div>
          )}
          {result?.status === "revoked" && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              Este pago fue reembolsado o anulado. Si es un error, escribinos.
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            className="w-full text-muted-foreground"
            onClick={() => openUpgradeWhatsApp("¡Hola! Pagué F7 Manager Pro con tarjeta y necesito ayuda para activar mi plan.")}
          >
            <MessageCircle className="mr-2 h-4 w-4" />
            ¿Necesitás ayuda? Escribinos por WhatsApp
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
