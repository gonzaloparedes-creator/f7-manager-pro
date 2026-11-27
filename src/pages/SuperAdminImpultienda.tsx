import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Copy, CreditCard, ExternalLink, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PLAN_LABELS, type Cycle, type PlanType } from "@/lib/plans";
import { CYCLE_LABELS, formatDateISO } from "@/lib/subscriptionReceipt";
import { ACTIVATE_PATH } from "@/lib/impultienda";
import type { Tables } from "@/integrations/supabase/types";

// /superadmin/impultienda: los clientes que pagan con tarjeta en el checkout de Impultienda
// (débito automático) y cada aviso que mandó Impultienda, tal cual llegó.

type Sub = Tables<"impultienda_subscriptions">;
type Ev = Tables<"impultienda_events">;
type Invite = { id: string; code: string; used_at: string | null; revoked_at: string | null };

const STATUS: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  active: { label: "Activa", variant: "default" },
  payment_failed: { label: "Cobro fallido", variant: "destructive" },
  canceled: { label: "Cancelada", variant: "outline" },
  refunded: { label: "Reembolsada", variant: "outline" },
  chargeback: { label: "Contracargo", variant: "destructive" },
};

function money(amount: number | null, currency: string | null) {
  if (amount == null) return "—";
  return currency === "PYG" ? `${amount.toLocaleString("es-PY")} Gs.` : `US$ ${amount.toLocaleString("en-US")}`;
}

function waLink(phone: string | null, text: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copiado`);
  } catch {
    toast.error("No se pudo copiar");
  }
}

export default function SuperAdminImpultienda() {
  const { isSuperAdmin, loading: roleLoading } = useSuperAdmin();
  const [subs, setSubs] = useState<Sub[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [companies, setCompanies] = useState<Record<string, string>>({});
  const [invites, setInvites] = useState<Record<string, Invite>>({});
  const [loading, setLoading] = useState(true);
  const origin = window.location.origin;

  const load = useCallback(async () => {
    setLoading(true);
    const [s, e] = await Promise.all([
      supabase.from("impultienda_subscriptions").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("impultienda_events").select("*").order("received_at", { ascending: false }).limit(40),
    ]);
    if (s.error || e.error) toast.error("No se pudieron cargar los cobros de Impultienda");
    const subRows = s.data ?? [];
    setSubs(subRows);
    setEvents(e.data ?? []);

    const companyIds = [...new Set(subRows.map((r) => r.company_id).filter(Boolean))] as string[];
    const inviteIds = [...new Set(subRows.map((r) => r.invite_id).filter(Boolean))] as string[];
    const [c, i] = await Promise.all([
      companyIds.length ? supabase.from("companies").select("id, name").in("id", companyIds) : Promise.resolve({ data: [] }),
      inviteIds.length
        ? supabase.from("signup_invites").select("id, code, used_at, revoked_at").in("id", inviteIds)
        : Promise.resolve({ data: [] }),
    ]);
    setCompanies(Object.fromEntries((c.data ?? []).map((r: { id: string; name: string }) => [r.id, r.name])));
    setInvites(Object.fromEntries((i.data ?? []).map((r: Invite) => [r.id, r])));
    setLoading(false);
  }, []);

  useEffect(() => {
    document.title = "Cobros con Impultienda — F7 Manager Pro";
  }, []);
  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin, load]);

  if (roleLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />;

  const failedEvents = events.filter((e) => e.error);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="icon">
              <Link to="/superadmin" aria-label="Volver">
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                <CreditCard className="h-6 w-6 text-primary" /> Cobros con Impultienda
              </h1>
              <p className="text-sm text-muted-foreground">
                Débito automático con tarjeta. Cada pago renueva el plan y emite el recibo con su ingreso en Finanzas F7.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <a href="https://impultienda.ar/dashboard/f7manager/inicio" target="_blank" rel="noreferrer">
                Panel de Impultienda <ExternalLink className="ml-1 h-3.5 w-3.5" />
              </a>
            </Button>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={"mr-1 h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} /> Actualizar
            </Button>
          </div>
        </div>

        {failedEvents.length > 0 && (
          <Card className="border-destructive/50">
            <CardContent className="p-4 text-sm">
              <p className="font-medium text-destructive">
                {failedEvents.length === 1 ? "1 aviso no se pudo aplicar" : `${failedEvents.length} avisos no se pudieron aplicar`}
              </p>
              <p className="text-muted-foreground">
                Impultienda los reintenta solo durante ~32 horas. Mirá el detalle abajo, en «Últimos avisos».
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Suscripciones</CardTitle>
            <CardDescription>
              Quien pagó y todavía no creó su cuenta tiene un link de alta: se lo podés mandar por WhatsApp. Él también lo
              obtiene solo en {origin}
              {ACTIVATE_PATH} con su email y número de pedido.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!loading && subs.length === 0 && (
              <p className="text-sm text-muted-foreground">Todavía no hay pagos con tarjeta.</p>
            )}
            {subs.map((s) => {
              const st = STATUS[s.status] ?? { label: s.status, variant: "outline" as const };
              const inv = s.invite_id ? invites[s.invite_id] : null;
              const link = inv ? `${origin}/empezar/${inv.code}` : null;
              const pendingInvite = inv && !inv.used_at && !inv.revoked_at;
              const wa =
                pendingInvite && link
                  ? waLink(
                      s.buyer_phone,
                      `¡Hola${s.buyer_name ? ` ${s.buyer_name.split(" ")[0]}` : ""}! Gracias por suscribirte a F7 Manager Pro (Plan ${
                        PLAN_LABELS[s.plan_type as PlanType]
                      }). Creá tu cuenta acá, ya con tu plan activo: ${link}`,
                    )
                  : null;
              return (
                <div key={s.sub_key} className="rounded-lg border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {s.buyer_name || s.buyer_email}{" "}
                        <span className="font-normal text-muted-foreground">
                          · Plan {PLAN_LABELS[s.plan_type as PlanType]} {CYCLE_LABELS[s.billing_cycle as Cycle]?.toLowerCase()}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {s.buyer_email}
                        {s.buyer_phone ? ` · ${s.buyer_phone}` : ""}
                        {s.buyer_country ? ` · ${s.buyer_country}` : ""}
                        {s.order_number ? ` · pedido #${s.order_number}` : ""}
                      </p>
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                  <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-4">
                    <span>Cobro: {money(s.amount, s.currency)}</span>
                    <span>
                      Pagos: {s.payments_count}
                      {s.bonus_months > 0 && (
                        <span className="ml-1 font-medium text-primary">
                          · +{s.bonus_months === 1 ? "1 mes" : `${s.bonus_months} meses`} de regalo
                        </span>
                      )}
                    </span>
                    <span>Último: {s.last_paid_on ? formatDateISO(s.last_paid_on) : "—"}</span>
                    <span>Cubierto hasta: {s.current_period_end ? formatDateISO(s.current_period_end) : "—"}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    {s.company_id ? (
                      <span>
                        Empresa: <strong>{companies[s.company_id] ?? "…"}</strong>
                      </span>
                    ) : inv ? (
                      <span>
                        Link de alta:{" "}
                        <strong>{inv.used_at ? "usado" : inv.revoked_at ? "anulado" : "sin usar"}</strong>
                      </span>
                    ) : (
                      <span>Sin empresa ni link</span>
                    )}
                    {pendingInvite && link && (
                      <Button size="sm" variant="outline" className="h-7" onClick={() => copy(link, "Link")}>
                        <Copy className="mr-1 h-3 w-3" /> Copiar link
                      </Button>
                    )}
                    {wa && (
                      <Button asChild size="sm" variant="outline" className="h-7">
                        <a href={wa} target="_blank" rel="noreferrer">
                          <MessageCircle className="mr-1 h-3 w-3" /> Mandar por WhatsApp
                        </a>
                      </Button>
                    )}
                    {(s.status === "refunded" || s.status === "chargeback") && (
                      <span className="text-destructive">
                        Revisá si hay que anular el recibo en Recibos de pagos y cancelar la suscripción en Impul Pay.
                      </span>
                    )}
                    {s.status === "canceled" && (
                      <span className="text-muted-foreground">No se renueva: el plan vence en su fecha.</span>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Últimos avisos</CardTitle>
            <CardDescription>Lo que mandó Impultienda, tal cual llegó (los 40 más recientes).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {!loading && events.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Todavía no llegó ningún aviso. Configurá los webhooks en Impultienda y usá «Probar».
              </p>
            )}
            {events.map((e) => (
              <details key={e.delivery_id} className="rounded-md border border-border p-2 text-xs">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                  <span className="font-mono">{e.event}</span>
                  {e.is_test && <Badge variant="secondary">prueba</Badge>}
                  <span className="text-muted-foreground">{new Date(e.received_at).toLocaleString("es-PY")}</span>
                  <span className={e.error ? "text-destructive" : "text-muted-foreground"}>
                    {e.error ? `error: ${e.error}` : e.result ?? "sin procesar"}
                  </span>
                </summary>
                <pre className="mt-2 max-h-80 overflow-auto rounded bg-muted p-2">{JSON.stringify(e.payload, null, 2)}</pre>
              </details>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
