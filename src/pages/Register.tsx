import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { Wrench, Sparkles, Search, Check, ShieldCheck, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { COUNTRIES, PY_DEPARTMENTS, citiesForDepartment } from "@/lib/locations";
import PhoneInput, { type CountryData } from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { OFFER_GUARANTEE_DAYS } from "@/lib/ofertaOffer";
import { formatDateISO } from "@/lib/subscriptionReceipt";
import { invitePlanLine, type PublicSignupInvite } from "@/lib/signupInvites";
import { openUpgradeWhatsApp } from "@/lib/upgrade";

const REPAIRS_BUCKETS = ["1 a 5", "6 a 15", "16 a 30", "Más de 30"];

const DIAL_CODES: Record<string, string> = {
  PY: "595", AR: "54", BR: "55", BO: "591", UY: "598", CL: "56",
};

// Combobox con buscador para listas largas (departamentos/ciudades) — mismo
// patrón Popover+Command que ya usa el buscador de clientes en Modo Lote,
// pero genérico porque acá hace falta dos veces con listas distintas.
function SearchableSelect({
  value, onChange, options, placeholder, searchPlaceholder, emptyText, disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className="w-full justify-start font-normal"
        >
          <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
          {value ? <span className="truncate">{value}</span> : <span className="truncate text-muted-foreground">{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command filter={(itemValue, s) => (itemValue.toLowerCase().includes(s.toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder={searchPlaceholder} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt}
                  value={opt}
                  onSelect={() => { onChange(opt); setOpen(false); setSearch(""); }}
                >
                  <Check className={cn("mr-2 h-4 w-4", value === opt ? "opacity-100" : "opacity-0")} />
                  {opt}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function Register() {
  const [searchParams] = useSearchParams();
  const refSlug = searchParams.get("ref");
  // /empezar/:code: link de alta pagada (un solo uso) que se manda después del pago.
  const { code: inviteCode } = useParams<{ code: string }>();
  const [invite, setInvite] = useState<PublicSignupInvite | null>(null);
  const [checkingInvite, setCheckingInvite] = useState(!!inviteCode);

  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  // /activar manda el email con el que pagó en Impultienda.
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [checkingPartner, setCheckingPartner] = useState(!!refSlug);

  // Preguntas del Programa Fundadores — solo cuando llega por un link de aliado.
  const [hasOwnShop, setHasOwnShop] = useState<"si" | "no" | "">("");
  const [weeklyRepairs, setWeeklyRepairs] = useState("");
  const [previousSystem, setPreviousSystem] = useState("");

  // País por geolocalización de IP (api/geo.ts) — solo pre-selecciona,
  // el usuario siempre puede cambiarlo. Departamento/ciudad solo aplican a PY.
  const [country, setCountry] = useState("PY");
  const [department, setDepartment] = useState("");
  const [city, setCity] = useState("");
  const isParaguay = country === "PY";
  // El teléfono tiene su propio país (phoneIso2/dialCode), separado de
  // `country`: react-phone-input-2 conoce ~200 países (con buscador propio
  // en su dropdown de bandera), mientras que el selector "País" de arriba
  // solo cubre los 6 mercados principales + "Otro". Cambiar cualquiera de
  // los dos mantiene al otro sincronizado cuando el país coincide; si eligen
  // la bandera de un país fuera de esos 6, "País" pasa a "Otro" pero el
  // teléfono conserva el país/prefijo real que tocaron (no lo fuerza a PY).
  const [phoneIso2, setPhoneIso2] = useState("py");
  const [dialCode, setDialCode] = useState(DIAL_CODES.PY);
  const phone = `${dialCode}${phoneLocal}`;

  const selectCountry = (v: string) => {
    setCountry(v);
    setDepartment("");
    setCity("");
    if (v !== "OTHER") {
      setPhoneIso2(v.toLowerCase());
      setDialCode(DIAL_CODES[v] ?? DIAL_CODES.PY);
    }
  };

  const selectPhoneCountry = (iso2: string, dial: string) => {
    setPhoneIso2(iso2);
    setDialCode(dial);
    const matched = COUNTRIES.find((c) => c.code !== "OTHER" && c.code.toLowerCase() === iso2);
    setCountry(matched ? matched.code : "OTHER");
    setDepartment("");
    setCity("");
  };

  useEffect(() => { document.title = "Registro | F7 Manager Pro"; }, []);

  useEffect(() => {
    if (!inviteCode) return;
    supabase
      .rpc("get_signup_invite", { _code: inviteCode })
      .then(({ data }) => {
        const row = Array.isArray(data) ? data[0] : null;
        setInvite(row ? (row as PublicSignupInvite) : null);
        setCheckingInvite(false);
      });
  }, [inviteCode]);

  const isInviteFlow = !!inviteCode;
  const inviteUsable = !!invite?.usable;

  useEffect(() => {
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const detected = data?.country as string | undefined;
        if (detected && COUNTRIES.some((c) => c.code === detected)) selectCountry(detected);
      })
      .catch(() => { /* sin geo, se queda en Paraguay por defecto */ });
  }, []);

  useEffect(() => {
    if (!refSlug) { setCheckingPartner(false); return; }
    supabase
      .from("referral_partners")
      .select("name")
      .eq("slug", refSlug)
      .maybeSingle()
      .then(({ data }) => {
        setPartnerName(data?.name ?? null);
        setCheckingPartner(false);
      });
  }, [refSlug]);

  const isFounderFlow = !!partnerName;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFounderFlow && (!hasOwnShop || !weeklyRepairs)) {
      toast({ title: "Faltan datos", description: "Completá las dos preguntas para continuar.", variant: "destructive" });
      return;
    }
    if (isParaguay && !department) {
      toast({ title: "Faltan datos", description: "Elegí tu departamento.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/login`;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: fullName,
            business_name: businessName,
            phone,
            country,
            department: isParaguay ? department : "",
            city: isParaguay ? city : "",
            ...(isInviteFlow && inviteUsable ? { signup_invite: inviteCode } : {}),
            ...(isFounderFlow
              ? {
                  referral_slug: refSlug,
                  has_own_shop: hasOwnShop === "si" ? "true" : "false",
                  weekly_repairs_estimate: weeklyRepairs,
                  previous_system: previousSystem,
                }
              : {}),
          },
        },
      });
      setLoading(false);

      if (error) {
        let msg = error.message;
        if (error.message.includes("weak")) {
          msg = "La contraseña es muy débil. Debe incluir letras, números y símbolos.";
        } else if (error.message.includes("already registered") || error.message.includes("already exists")) {
          msg = "Este correo electrónico ya está registrado.";
        }
        toast({ title: "Error", description: msg, variant: "destructive" });
        return;
      }

      // Link de alta pagada: se le avisa la compra a Meta. Si falla, lo reintenta /superadmin/altas.
      if (isInviteFlow && inviteUsable && inviteCode) {
        supabase.functions.invoke("report-purchase", { body: { code: inviteCode } }).catch(() => {});
      }

      if (data?.session) {
        toast({ title: "¡Cuenta creada!", description: "Ingresando..." });
        navigate("/dashboard", { replace: true });
      } else {
        toast({
          title: "¡Cuenta creada!",
          description: "Te enviamos un correo de verificación. Por favor, revisá tu casilla (y Spam) para confirmar tu cuenta.",
        });
        navigate("/login", { replace: true });
      }
    } catch (err: any) {
      setLoading(false);
      toast({
        title: "Error",
        description: err?.message || "Ocurrió un error inesperado al registrar.",
        variant: "destructive",
      });
    }
  };

  if (isInviteFlow && checkingInvite) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (isInviteFlow && !inviteUsable) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background to-accent/10 p-4">
        <Card className="w-full max-w-md text-center shadow-elevated">
          <CardHeader>
            <CardTitle className="text-2xl">Este link ya no sirve</CardTitle>
            <CardDescription>
              {invite ? "Ya se usó para crear una cuenta o fue anulado." : "No encontramos este link de alta."} Escribinos por
              WhatsApp y lo revisamos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" onClick={() => openUpgradeWhatsApp("¡Hola! Mi link de alta de F7 Manager no funciona.")}>
              <MessageCircle className="h-4 w-4" /> Escribinos por WhatsApp
            </Button>
            <p className="text-sm text-muted-foreground">
              ¿Ya creaste tu cuenta?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Iniciá sesión
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background to-accent/10 p-4">
      <Card className="w-full max-w-md shadow-elevated">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
            <Wrench className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Crear cuenta</CardTitle>
          <CardDescription>
            {isInviteFlow ? "Tu plan ya está pago: creá tu cuenta y empezá hoy" : "Empezá a gestionar tus reparaciones"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isInviteFlow && invite && (
            <div className="mb-4 space-y-1 rounded-md border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm">
              <p className="font-semibold">
                {invitePlanLine(invite.plan_type, invite.billing_cycle)} · activo hasta el {formatDateISO(invite.plan_expires_at)}
              </p>
              <p className="flex items-start gap-1.5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Garantía de {OFFER_GUARANTEE_DAYS} días: si no te sirve, te devolvemos todo tu dinero.
              </p>
            </div>
          )}
          {!checkingPartner && isFounderFlow && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Te invitó <b>{partnerName}</b> al Programa Fundadores — completá tus datos y en breve activamos tu acceso.
              </span>
            </div>
          )}
          <form onSubmit={onSubmit} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nombre completo</Label>
              <Input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="businessName">Nombre del taller</Label>
              <Input id="businessName" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono</Label>
              <div className="flex gap-2">
                <PhoneInput
                  country={phoneIso2}
                  value={dialCode}
                  onChange={(_value, data) => {
                    const d = data as CountryData;
                    if (d.countryCode && d.dialCode) selectPhoneCountry(d.countryCode, d.dialCode);
                  }}
                  countryCodeEditable={false}
                  enableSearch
                  searchPlaceholder="Buscar país..."
                  specialLabel=""
                  inputProps={{ readOnly: true, tabIndex: -1, "aria-hidden": true }}
                  inputClass="!h-10 !w-24 !cursor-default !rounded-md !border-input !bg-background !pl-14 !text-sm !text-foreground"
                  buttonClass="!rounded-l-md !border-input !bg-background"
                  dropdownClass="!bg-popover !text-popover-foreground"
                  searchClass="!bg-background !text-foreground"
                  containerClass="!w-auto"
                />
                <Input
                  id="phone"
                  type="tel"
                  placeholder="981 123 456"
                  value={phoneLocal}
                  onChange={(e) => setPhoneLocal(e.target.value.replace(/\D/g, ""))}
                  className="flex-1"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
            </div>

            <div className="space-y-2">
              <Label>País</Label>
              <Select value={country} onValueChange={selectCountry}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {isParaguay && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Departamento</Label>
                  <SearchableSelect
                    value={department}
                    onChange={(v) => { setDepartment(v); setCity(""); }}
                    options={PY_DEPARTMENTS}
                    placeholder="Elegí uno"
                    searchPlaceholder="Buscar departamento..."
                    emptyText="Ningún departamento coincide."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ciudad</Label>
                  <SearchableSelect
                    value={city}
                    onChange={setCity}
                    options={citiesForDepartment(department)}
                    placeholder={department ? "Elegí una ciudad" : "Elegí primero el departamento"}
                    searchPlaceholder="Buscar ciudad..."
                    emptyText="Ninguna ciudad coincide."
                    disabled={!department}
                  />
                </div>
              </div>
            )}

            {isFounderFlow && (
              <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
                <div className="space-y-2">
                  <Label>¿Tenés local propio?</Label>
                  <Select value={hasOwnShop} onValueChange={(v) => setHasOwnShop(v as "si" | "no")}>
                    <SelectTrigger><SelectValue placeholder="Elegí una opción" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="si">Sí</SelectItem>
                      <SelectItem value="no">No, trabajo de forma independiente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>¿Cuántas reparaciones hacés por semana, aproximadamente?</Label>
                  <Select value={weeklyRepairs} onValueChange={setWeeklyRepairs}>
                    <SelectTrigger><SelectValue placeholder="Elegí una opción" /></SelectTrigger>
                    <SelectContent>
                      {REPAIRS_BUCKETS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="previousSystem">¿Usás algún sistema hoy para gestionar tu taller? (opcional)</Label>
                  <Input
                    id="previousSystem"
                    placeholder="Ej: cuaderno, Excel, otro sistema..."
                    value={previousSystem}
                    onChange={(e) => setPreviousSystem(e.target.value)}
                  />
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading || checkingPartner}>
              {loading ? "Creando..." : "Crear cuenta"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              ¿Ya tenés cuenta?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Iniciá sesión
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
