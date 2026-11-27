-- Cobro automático con Impultienda (débito mensual, semestral o anual con tarjeta).
--
-- El cliente paga en el checkout de Impultienda (f7manager.impultienda.ar, cobra Impul Pay)
-- y Impultienda le avisa a la función `impultienda-webhook`, que llama a las funciones de
-- abajo con la clave de servicio. Nada de esto lo puede llamar un usuario de la app.
--
--   * Primer pago (order.approved):
--       - si el email del comprador es el de un admin de una empresa que ya existe, se le
--         renueva el plan a esa empresa (igual que «Registrar pago»);
--       - si no, se crea un link de alta pagada (signup_invites, source = 'impultienda') y el
--         comprador lo obtiene en f7manager.com/activar con su email y su número de pedido.
--     En los dos casos se emite el recibo y se anota el ingreso en Finanzas F7 en la misma
--     transacción (si el recibo es en US$ y no hay tipo de cambio conocido, el ingreso queda
--     para «Importar recibos como ingresos»).
--   * Renovación (webhook de suscripciones): extiende el período «a continuación», con otro
--     recibo e ingreso. Un aviso de cobro que llega a menos de la mitad del período del
--     último registrado se toma como repetido (por ejemplo el aviso de alta que acompaña al
--     primer pago) y no se cobra dos veces.
--   * Baja, cobro fallido, reembolso, contracargo: solo cambian el estado. El acceso NO se
--     corta en el momento: el plan vence en su fecha y la suspensión automática de siempre
--     (vencimiento + días de gracia) hace el resto. Reembolsar o anular un recibo sigue
--     siendo una decisión del super admin.
--
-- Además:
--   * prevent_company_billing_self_update acepta la clave de servicio (sin usuario), además
--     del super admin. Un usuario común sigue sin poder tocar su plan.
--   * Las compras de Impultienda no se avisan a Meta desde F7: las avisa el checkout de
--     Impultienda con el mismo píxel. Por eso esos links nacen con meta_reported_at puesto.

-- ============================================================
-- 1. El servidor (clave de servicio) puede actualizar el plan
-- ============================================================
CREATE OR REPLACE FUNCTION public.prevent_company_billing_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF (NEW.plan_type IS DISTINCT FROM OLD.plan_type
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.founder_cohort IS DISTINCT FROM OLD.founder_cohort
      OR NEW.founder_cohort_at IS DISTINCT FROM OLD.founder_cohort_at
      OR NEW.is_paying IS DISTINCT FROM OLD.is_paying
      OR NEW.referral_partner_id IS DISTINCT FROM OLD.referral_partner_id
      OR NEW.billing_cycle IS DISTINCT FROM OLD.billing_cycle
      OR NEW.plan_paid_from IS DISTINCT FROM OLD.plan_paid_from
      OR NEW.plan_expires_at IS DISTINCT FROM OLD.plan_expires_at
      OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at)
     AND NOT public.is_super_admin(auth.uid())
     AND NOT (auth.uid() IS NULL AND COALESCE(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'Solo un super admin puede modificar el plan, el estado, el vencimiento, la prueba gratis o los datos del programa de fundadores';
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- 2. Tablas
-- ============================================================

-- Qué producto de Impultienda es qué plan. El id del producto no cambia aunque se lo
-- renombre o se le cambie el precio en Impultienda.
CREATE TABLE IF NOT EXISTS public.impultienda_products (
  product_id uuid PRIMARY KEY,
  plan_type text NOT NULL CHECK (plan_type IN ('starter', 'pro', 'business', 'retail')),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('mensual', 'semestral', 'anual')),
  UNIQUE (plan_type, billing_cycle)
);

INSERT INTO public.impultienda_products (product_id, plan_type, billing_cycle) VALUES
  ('37ed8ca3-4753-4d9b-b651-764634a8954d', 'starter',  'mensual'),
  ('d0213350-8e37-4256-b019-10a2b464d0df', 'starter',  'semestral'),
  ('4cd1069f-4e44-4b31-9431-4734b1688005', 'starter',  'anual'),
  ('e4abf44f-16fc-4817-9f05-1db4b9ef9f01', 'pro',      'mensual'),
  ('bc02f70e-7c89-49f9-9359-1bd12bbbd9a0', 'pro',      'semestral'),
  ('a5e5b1ca-0031-4ded-b1a7-27607eaade65', 'pro',      'anual'),
  ('e7a28ca0-d9ac-4a80-9bd3-55940b8cc20f', 'business', 'mensual'),
  ('23534f61-ef16-4017-a4e3-3bf34e51257e', 'business', 'semestral'),
  ('145f632a-e499-48c9-aee2-022613322b4c', 'business', 'anual'),
  ('3231ee58-12cb-45d4-88ee-9d4bc14c34df', 'retail',   'mensual'),
  ('9b952b37-d886-451c-873b-e7872c1df2ce', 'retail',   'semestral'),
  ('67aa6a1f-e9da-4cda-8e45-35e423127309', 'retail',   'anual')
ON CONFLICT (product_id) DO NOTHING;

-- Una fila por suscripción de Impultienda. sub_key = el subscription_id de Impultienda
-- (o, si un pedido no lo trae, 'order:' + order_id).
CREATE TABLE IF NOT EXISTS public.impultienda_subscriptions (
  sub_key text PRIMARY KEY CHECK (char_length(sub_key) BETWEEN 3 AND 120),
  order_id text,
  order_number integer,
  product_id uuid,
  plan_type text NOT NULL CHECK (plan_type IN ('starter', 'pro', 'business', 'retail')),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('mensual', 'semestral', 'anual')),
  buyer_email text NOT NULL,
  buyer_name text,
  buyer_phone text,
  buyer_country text,
  amount numeric(14,2),
  currency text CHECK (currency IS NULL OR currency IN ('PYG', 'USD')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'payment_failed', 'canceled', 'refunded', 'chargeback')),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  invite_id uuid REFERENCES public.signup_invites(id) ON DELETE SET NULL,
  current_period_end date,
  last_paid_on date,
  payments_count integer NOT NULL DEFAULT 0,
  last_event text,
  last_event_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_impultienda_subs_email ON public.impultienda_subscriptions (lower(buyer_email));
CREATE INDEX IF NOT EXISTS idx_impultienda_subs_order ON public.impultienda_subscriptions (order_number);
CREATE INDEX IF NOT EXISTS idx_impultienda_subs_company ON public.impultienda_subscriptions (company_id);

-- Cada aviso recibido, tal cual llegó (idempotencia por el id de entrega y diagnóstico).
CREATE TABLE IF NOT EXISTS public.impultienda_events (
  delivery_id text PRIMARY KEY CHECK (char_length(delivery_id) BETWEEN 1 AND 120),
  event text NOT NULL,
  is_test boolean NOT NULL DEFAULT false,
  sub_key text,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  result text,
  error text
);

CREATE INDEX IF NOT EXISTS idx_impultienda_events_received ON public.impultienda_events (received_at DESC);

-- Links de alta pagada que vienen de Impultienda.
ALTER TABLE public.signup_invites
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'impultienda')),
  ADD COLUMN IF NOT EXISTS impultienda_sub_key text,
  ADD COLUMN IF NOT EXISTS buyer_email text,
  ADD COLUMN IF NOT EXISTS receipt_id uuid REFERENCES public.subscription_receipts(id) ON DELETE SET NULL;

-- RLS: solo el super admin lee (y nadie escribe desde la app: escribe el servidor).
ALTER TABLE public.impultienda_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.impultienda_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.impultienda_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins read impultienda products" ON public.impultienda_products;
CREATE POLICY "Super admins read impultienda products" ON public.impultienda_products
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Super admins read impultienda subscriptions" ON public.impultienda_subscriptions;
CREATE POLICY "Super admins read impultienda subscriptions" ON public.impultienda_subscriptions
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "Super admins read impultienda events" ON public.impultienda_events;
CREATE POLICY "Super admins read impultienda events" ON public.impultienda_events
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

REVOKE ALL ON public.impultienda_products, public.impultienda_subscriptions, public.impultienda_events FROM anon;
REVOKE ALL ON public.impultienda_products, public.impultienda_subscriptions, public.impultienda_events FROM authenticated;
GRANT SELECT ON public.impultienda_products, public.impultienda_subscriptions, public.impultienda_events TO authenticated;
GRANT ALL ON public.impultienda_products, public.impultienda_subscriptions, public.impultienda_events TO service_role;

-- ============================================================
-- 3. Ayudantes internos
-- ============================================================

-- Mismo cálculo que computePeriodEnd() en src/lib/subscriptionReceipt.ts.
CREATE OR REPLACE FUNCTION public.f7_period_end(_start date, _cycle text)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (_start + make_interval(months => CASE _cycle WHEN 'mensual' THEN 1 WHEN 'semestral' THEN 6 ELSE 12 END))::date - 1;
$$;

-- Mismo criterio que renewalStart() en src/lib/planExpiry.ts.
CREATE OR REPLACE FUNCTION public.f7_renewal_start(_current_expires date, _today date)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN _current_expires IS NOT NULL AND _current_expires >= _today THEN _current_expires + 1 ELSE _today END;
$$;

-- La empresa de la que este email es admin (la más antigua si hubiera varias).
CREATE OR REPLACE FUNCTION public.f7_company_for_admin_email(_email text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.company_id
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'admin'
  WHERE lower(u.email) = lower(btrim(_email))
    AND p.company_id IS NOT NULL
  ORDER BY u.created_at
  LIMIT 1;
$$;

-- Recibo + ingreso de un cobro de Impultienda. Devuelve el id del recibo.
CREATE OR REPLACE FUNCTION public.f7_impultienda_issue_receipt(
  _company_id uuid, _sub public.impultienda_subscriptions, _start date, _end date,
  _paid_on date, _amount numeric, _currency text, _reference text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_receipt public.subscription_receipts%ROWTYPE;
  v_category uuid;
  v_fx numeric;
  v_name text;
BEGIN
  IF _company_id IS NOT NULL THEN
    SELECT name INTO v_name FROM public.companies WHERE id = _company_id;
  END IF;

  INSERT INTO public.subscription_receipts (
    company_id, customer_name, customer_email, customer_phone,
    plan_type, billing_cycle, period_start, period_end, payment_date,
    subtotal, discount_amount, amount, currency,
    payment_method, payment_reference, description, issuer_name
  ) VALUES (
    _company_id,
    COALESCE(NULLIF(btrim(COALESCE(_sub.buyer_name, '')), ''), v_name, _sub.buyer_email),
    _sub.buyer_email,
    NULLIF(btrim(COALESCE(_sub.buyer_phone, '')), ''),
    _sub.plan_type, _sub.billing_cycle, _start, _end, _paid_on,
    _amount, 0, _amount, _currency,
    'Tarjeta (Impultienda, débito automático)',
    left(_reference, 120),
    'Suscripción a F7 Manager Pro',
    'F7 Manager Pro'
  )
  RETURNING * INTO v_receipt;

  SELECT id INTO v_category FROM public.f7_finance_categories
   WHERE kind = 'ingreso' AND name = 'Suscripciones' AND active
   ORDER BY sort_order NULLS LAST LIMIT 1;

  IF _currency = 'USD' THEN
    SELECT fx_rate INTO v_fx FROM public.f7_finance_entries
     WHERE currency = 'USD' AND fx_rate IS NOT NULL AND voided_at IS NULL
     ORDER BY entry_date DESC, created_at DESC LIMIT 1;
  END IF;

  -- Sin categoría o sin tipo de cambio para US$: el recibo queda y el ingreso se importa
  -- después desde Finanzas F7 («Importar recibos como ingresos»).
  IF v_category IS NOT NULL AND (_currency = 'PYG' OR v_fx IS NOT NULL) THEN
    INSERT INTO public.f7_finance_entries (
      kind, entry_date, description, category_id, amount, currency, fx_rate,
      status, partner_id, payment_method, receipt_id
    ) VALUES (
      'ingreso', v_receipt.payment_date,
      left('Recibo ' || v_receipt.receipt_number || ' · ' || v_receipt.customer_name, 200),
      v_category, v_receipt.amount, v_receipt.currency,
      CASE WHEN _currency = 'USD' THEN v_fx ELSE NULL END,
      'pagado', NULL, v_receipt.payment_method, v_receipt.id
    );
  END IF;

  RETURN v_receipt.id;
END;
$$;

-- ============================================================
-- 4. Primer pago
-- ============================================================
-- _p: sub_key, order_id, order_number, product_id, buyer_email, buyer_name, buyer_phone,
--     buyer_country, amount, currency ('PYG'|'USD'), paid_on (fecha), event
CREATE OR REPLACE FUNCTION public.impultienda_record_purchase(_p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'America/Asuncion')::date;
  v_prod public.impultienda_products%ROWTYPE;
  v_sub public.impultienda_subscriptions%ROWTYPE;
  v_company public.companies%ROWTYPE;
  v_company_id uuid;
  v_paid_on date;
  v_start date;
  v_end date;
  v_amount numeric;
  v_currency text;
  v_receipt uuid;
  v_invite public.signup_invites%ROWTYPE;
  v_email text := lower(btrim(COALESCE(_p->>'buyer_email', '')));
BEGIN
  IF v_email = '' OR position('@' IN v_email) = 0 THEN
    RAISE EXCEPTION 'El pedido no trae el email del comprador';
  END IF;

  SELECT * INTO v_prod FROM public.impultienda_products WHERE product_id = (_p->>'product_id')::uuid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'product_not_mapped');
  END IF;

  v_paid_on := LEAST(COALESCE(NULLIF(_p->>'paid_on', '')::date, v_today), v_today);
  v_amount := NULLIF(_p->>'amount', '')::numeric;
  v_currency := COALESCE(NULLIF(_p->>'currency', ''), 'USD');
  IF v_currency NOT IN ('PYG', 'USD') OR v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Monto o moneda del pedido no válidos';
  END IF;

  INSERT INTO public.impultienda_subscriptions AS s (
    sub_key, order_id, order_number, product_id, plan_type, billing_cycle,
    buyer_email, buyer_name, buyer_phone, buyer_country, amount, currency
  ) VALUES (
    _p->>'sub_key', _p->>'order_id', NULLIF(_p->>'order_number', '')::integer, v_prod.product_id,
    v_prod.plan_type, v_prod.billing_cycle, v_email,
    NULLIF(btrim(COALESCE(_p->>'buyer_name', '')), ''),
    NULLIF(btrim(COALESCE(_p->>'buyer_phone', '')), ''),
    NULLIF(btrim(COALESCE(_p->>'buyer_country', '')), ''),
    v_amount, v_currency
  )
  ON CONFLICT (sub_key) DO NOTHING;

  SELECT * INTO v_sub FROM public.impultienda_subscriptions WHERE sub_key = _p->>'sub_key' FOR UPDATE;
  IF v_sub.payments_count > 0 THEN
    RETURN jsonb_build_object('result', 'duplicate');
  END IF;

  v_company_id := public.f7_company_for_admin_email(v_email);

  IF v_company_id IS NOT NULL THEN
    SELECT * INTO v_company FROM public.companies WHERE id = v_company_id FOR UPDATE;
    v_start := public.f7_renewal_start(v_company.plan_expires_at, v_today);
    v_end := public.f7_period_end(v_start, v_prod.billing_cycle);

    v_receipt := public.f7_impultienda_issue_receipt(
      v_company_id, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency,
      'Impultienda pedido #' || COALESCE(_p->>'order_number', _p->>'order_id'));

    UPDATE public.companies
       SET plan_type = v_prod.plan_type,
           billing_cycle = v_prod.billing_cycle,
           plan_paid_from = v_start,
           plan_expires_at = v_end,
           is_paying = true,
           is_active = true
     WHERE id = v_company_id;

    UPDATE public.impultienda_subscriptions
       SET company_id = v_company_id, current_period_end = v_end, last_paid_on = v_paid_on,
           payments_count = 1, status = 'active', last_event = _p->>'event', last_event_at = now(),
           updated_at = now()
     WHERE sub_key = v_sub.sub_key;

    RETURN jsonb_build_object('result', 'renewed_company', 'company_id', v_company_id, 'period_end', v_end);
  END IF;

  -- Cliente nuevo: link de alta pagada para que cree su cuenta.
  v_start := v_today;
  v_end := public.f7_period_end(v_start, v_prod.billing_cycle);

  v_receipt := public.f7_impultienda_issue_receipt(
    NULL, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency,
    'Impultienda pedido #' || COALESCE(_p->>'order_number', _p->>'order_id'));

  INSERT INTO public.signup_invites (
    plan_type, billing_cycle, plan_paid_from, plan_expires_at, note, created_by,
    amount_gs, meta_reported_at, source, impultienda_sub_key, buyer_email, receipt_id
  ) VALUES (
    v_prod.plan_type, v_prod.billing_cycle, v_start, v_end,
    left('Impultienda #' || COALESCE(_p->>'order_number', '?') || ' · '
         || COALESCE(NULLIF(btrim(COALESCE(_p->>'buyer_name', '')), ''), v_email)
         || COALESCE(' · ' || NULLIF(btrim(COALESCE(_p->>'buyer_phone', '')), ''), ''), 300),
    NULL,
    CASE WHEN v_currency = 'PYG' THEN round(v_amount)::integer ELSE NULL END,
    now(), 'impultienda', v_sub.sub_key, v_email, v_receipt
  )
  RETURNING * INTO v_invite;

  UPDATE public.impultienda_subscriptions
     SET invite_id = v_invite.id, current_period_end = v_end, last_paid_on = v_paid_on,
         payments_count = 1, status = 'active', last_event = _p->>'event', last_event_at = now(),
         updated_at = now()
   WHERE sub_key = v_sub.sub_key;

  RETURN jsonb_build_object('result', 'invite_created', 'invite_code', v_invite.code, 'period_end', v_end);
END;
$$;

-- ============================================================
-- 5. Renovación
-- ============================================================
-- _p: sub_key, paid_on, amount?, currency?, event
CREATE OR REPLACE FUNCTION public.impultienda_record_renewal(_p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'America/Asuncion')::date;
  v_sub public.impultienda_subscriptions%ROWTYPE;
  v_company public.companies%ROWTYPE;
  v_invite public.signup_invites%ROWTYPE;
  v_paid_on date;
  v_min_gap integer;
  v_start date;
  v_end date;
  v_amount numeric;
  v_currency text;
BEGIN
  SELECT * INTO v_sub FROM public.impultienda_subscriptions WHERE sub_key = _p->>'sub_key' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'unknown_subscription');
  END IF;

  v_paid_on := LEAST(COALESCE(NULLIF(_p->>'paid_on', '')::date, v_today), v_today);
  v_min_gap := CASE v_sub.billing_cycle WHEN 'mensual' THEN 15 WHEN 'semestral' THEN 90 ELSE 180 END;
  IF v_sub.last_paid_on IS NOT NULL AND v_paid_on - v_sub.last_paid_on < v_min_gap THEN
    RETURN jsonb_build_object('result', 'duplicate');
  END IF;

  v_amount := COALESCE(NULLIF(_p->>'amount', '')::numeric, v_sub.amount);
  v_currency := COALESCE(NULLIF(_p->>'currency', ''), v_sub.currency, 'USD');
  IF v_currency NOT IN ('PYG', 'USD') OR v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Monto o moneda de la renovación no válidos';
  END IF;

  IF v_sub.company_id IS NOT NULL THEN
    SELECT * INTO v_company FROM public.companies WHERE id = v_sub.company_id FOR UPDATE;
    v_start := public.f7_renewal_start(v_company.plan_expires_at, v_today);
    v_end := public.f7_period_end(v_start, v_sub.billing_cycle);

    PERFORM public.f7_impultienda_issue_receipt(
      v_sub.company_id, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency,
      'Impultienda renovación · pedido #' || COALESCE(v_sub.order_number::text, v_sub.order_id, v_sub.sub_key));

    UPDATE public.companies
       SET plan_type = v_sub.plan_type, billing_cycle = v_sub.billing_cycle,
           plan_paid_from = v_start, plan_expires_at = v_end, is_paying = true, is_active = true
     WHERE id = v_sub.company_id;
  ELSIF v_sub.invite_id IS NOT NULL THEN
    -- Todavía no creó la cuenta: se alarga el link.
    SELECT * INTO v_invite FROM public.signup_invites WHERE id = v_sub.invite_id FOR UPDATE;
    v_start := public.f7_renewal_start(v_invite.plan_expires_at, v_today);
    v_end := public.f7_period_end(v_start, v_sub.billing_cycle);

    PERFORM public.f7_impultienda_issue_receipt(
      NULL, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency,
      'Impultienda renovación · pedido #' || COALESCE(v_sub.order_number::text, v_sub.order_id, v_sub.sub_key));

    UPDATE public.signup_invites SET plan_expires_at = v_end WHERE id = v_invite.id;
  ELSE
    RETURN jsonb_build_object('result', 'no_company');
  END IF;

  UPDATE public.impultienda_subscriptions
     SET current_period_end = v_end, last_paid_on = v_paid_on, payments_count = payments_count + 1,
         status = 'active', last_event = _p->>'event', last_event_at = now(), updated_at = now()
   WHERE sub_key = v_sub.sub_key;

  RETURN jsonb_build_object('result', 'renewed', 'period_end', v_end);
END;
$$;

-- ============================================================
-- 6. Cambio de estado (baja, cobro fallido, reembolso, contracargo)
-- ============================================================
CREATE OR REPLACE FUNCTION public.impultienda_set_status(_sub_key text, _status text, _event text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_sub public.impultienda_subscriptions%ROWTYPE;
BEGIN
  IF _status NOT IN ('active', 'payment_failed', 'canceled', 'refunded', 'chargeback') THEN
    RAISE EXCEPTION 'Estado no válido';
  END IF;
  SELECT * INTO v_sub FROM public.impultienda_subscriptions WHERE sub_key = _sub_key FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'unknown_subscription');
  END IF;

  UPDATE public.impultienda_subscriptions
     SET status = _status, last_event = _event, last_event_at = now(), updated_at = now()
   WHERE sub_key = _sub_key;

  -- Reembolso o contracargo del primer pago antes de crear la cuenta: el link deja de servir.
  IF _status IN ('refunded', 'chargeback') AND v_sub.invite_id IS NOT NULL THEN
    UPDATE public.signup_invites SET revoked_at = now()
     WHERE id = v_sub.invite_id AND used_at IS NULL AND revoked_at IS NULL;
  END IF;

  RETURN jsonb_build_object('result', _status);
END;
$$;

-- Solo el servidor (clave de servicio).
REVOKE ALL ON FUNCTION public.f7_company_for_admin_email(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.f7_impultienda_issue_receipt(uuid, public.impultienda_subscriptions, date, date, date, numeric, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.impultienda_record_purchase(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.impultienda_record_renewal(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.impultienda_set_status(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.f7_company_for_admin_email(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.f7_impultienda_issue_receipt(uuid, public.impultienda_subscriptions, date, date, date, numeric, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.impultienda_record_purchase(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.impultienda_record_renewal(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.impultienda_set_status(text, text, text) TO service_role;

-- ============================================================
-- 7. Al crear la cuenta con el link: se le asignan la suscripción y el recibo
-- ============================================================
CREATE OR REPLACE FUNCTION public.impultienda_link_invite_company()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.used_company_id IS NOT NULL AND OLD.used_company_id IS NULL AND NEW.source = 'impultienda' THEN
    UPDATE public.impultienda_subscriptions
       SET company_id = NEW.used_company_id, updated_at = now()
     WHERE invite_id = NEW.id AND company_id IS NULL;

    -- Recibos emitidos antes de que existiera la empresa (primer pago y renovaciones).
    UPDATE public.subscription_receipts r
       SET company_id = NEW.used_company_id
     WHERE r.company_id IS NULL
       AND r.customer_email = NEW.buyer_email
       AND r.payment_method = 'Tarjeta (Impultienda, débito automático)';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS impultienda_link_invite_company ON public.signup_invites;
CREATE TRIGGER impultienda_link_invite_company
  AFTER UPDATE OF used_company_id ON public.signup_invites
  FOR EACH ROW EXECUTE FUNCTION public.impultienda_link_invite_company();

-- ============================================================
-- 8. Página pública /activar: email + número de pedido → link de alta
-- ============================================================
-- status: ready (devuelve el código), used (ya creó la cuenta: que inicie sesión),
--         existing (el pago se aplicó a su cuenta de siempre), revoked, pending (todavía no
--         llegó el aviso del pago o los datos no coinciden).
CREATE OR REPLACE FUNCTION public.claim_impultienda_purchase(_email text, _order_number integer)
RETURNS TABLE (status text, code text, plan_type text, billing_cycle text, plan_expires_at date)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_sub public.impultienda_subscriptions%ROWTYPE;
  v_inv public.signup_invites%ROWTYPE;
BEGIN
  SELECT * INTO v_sub FROM public.impultienda_subscriptions s
   WHERE s.order_number = _order_number
     AND lower(s.buyer_email) = lower(btrim(COALESCE(_email, '')))
   LIMIT 1;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'pending'::text, NULL::text, NULL::text, NULL::text, NULL::date;
    RETURN;
  END IF;

  IF v_sub.invite_id IS NULL THEN
    RETURN QUERY SELECT 'existing'::text, NULL::text, v_sub.plan_type, v_sub.billing_cycle, v_sub.current_period_end;
    RETURN;
  END IF;

  SELECT * INTO v_inv FROM public.signup_invites WHERE id = v_sub.invite_id;
  IF v_inv.used_at IS NOT NULL THEN
    RETURN QUERY SELECT 'used'::text, NULL::text, v_inv.plan_type, v_inv.billing_cycle, v_inv.plan_expires_at;
  ELSIF v_inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'revoked'::text, NULL::text, v_inv.plan_type, v_inv.billing_cycle, v_inv.plan_expires_at;
  ELSE
    RETURN QUERY SELECT 'ready'::text, v_inv.code, v_inv.plan_type, v_inv.billing_cycle, v_inv.plan_expires_at;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_impultienda_purchase(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_impultienda_purchase(text, integer) TO anon, authenticated;
