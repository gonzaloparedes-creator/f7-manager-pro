-- Promos de «meses de regalo» para el primer pago con tarjeta (Impultienda).
-- Primera: Black Friday 2026, del viernes 27/11 al lunes 30/11 (hora de Asunción):
-- quien se suscribe paga su plan normal y F7 le suma 1 mes más al plan.
--
-- Por qué así y no con un cupón: en Impultienda los cupones no aplican a suscripciones, e
-- Impul Pay cobra siempre el mismo precio en cada renovación. El débito sigue siendo mensual
-- desde el día de la compra; el mes de regalo se suma al final del plan (el cliente queda
-- siempre un mes adelantado, y si se da de baja conserva ese mes).
-- Solo cuenta el PRIMER pago (impultienda_record_purchase); las renovaciones no.

CREATE TABLE IF NOT EXISTS public.f7_promos (
  code text PRIMARY KEY CHECK (char_length(code) BETWEEN 3 AND 60),
  label text NOT NULL CHECK (char_length(label) BETWEEN 3 AND 120),
  starts_on date NOT NULL,            -- inclusive, fecha de Asunción
  ends_on date NOT NULL,              -- inclusive, fecha de Asunción
  bonus_months integer NOT NULL CHECK (bonus_months BETWEEN 1 AND 12),
  cycles text[],                      -- NULL = todos los ciclos
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on),
  CHECK (cycles IS NULL OR cycles <@ ARRAY['mensual', 'semestral', 'anual']::text[])
);

ALTER TABLE public.f7_promos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.f7_promos FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "f7_promos super admin read" ON public.f7_promos;
CREATE POLICY "f7_promos super admin read" ON public.f7_promos
  FOR SELECT TO authenticated USING (public.is_super_admin(auth.uid()));

REVOKE ALL ON public.f7_promos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.f7_promos TO authenticated;
GRANT ALL ON public.f7_promos TO service_role;

INSERT INTO public.f7_promos (code, label, starts_on, ends_on, bonus_months, cycles)
VALUES ('black-friday-2026', 'Black Friday: 1 mes de regalo', '2026-11-27', '2026-11-30', 1, NULL)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.impultienda_subscriptions
  ADD COLUMN IF NOT EXISTS promo_code text REFERENCES public.f7_promos(code) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS bonus_months integer NOT NULL DEFAULT 0;

-- La promo que corresponde a un primer pago (la de más meses si hubiera dos).
CREATE OR REPLACE FUNCTION public.f7_promo_for(_paid_on date, _cycle text)
RETURNS public.f7_promos
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $$
  SELECT * FROM public.f7_promos
   WHERE active
     AND _paid_on BETWEEN starts_on AND ends_on
     AND (cycles IS NULL OR _cycle = ANY (cycles))
   ORDER BY bonus_months DESC, starts_on
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.f7_promo_for(date, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.f7_promo_for(date, text) TO service_role;

-- Primer pago: igual que antes, más los meses de regalo de la promo vigente el día del pago.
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
  v_promo public.f7_promos%ROWTYPE;
  v_bonus integer := 0;
  v_reference text;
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

  v_promo := public.f7_promo_for(v_paid_on, v_prod.billing_cycle);
  IF v_promo.code IS NOT NULL THEN
    v_bonus := v_promo.bonus_months;
  END IF;
  v_reference := 'Impultienda pedido #' || COALESCE(_p->>'order_number', _p->>'order_id')
    || CASE WHEN v_bonus > 0 THEN ' · ' || v_promo.label ELSE '' END;

  v_company_id := public.f7_company_for_admin_email(v_email);

  IF v_company_id IS NOT NULL THEN
    SELECT * INTO v_company FROM public.companies WHERE id = v_company_id FOR UPDATE;
    v_start := public.f7_renewal_start(v_company.plan_expires_at, v_today);
    v_end := (public.f7_period_end(v_start, v_prod.billing_cycle) + make_interval(months => v_bonus))::date;

    v_receipt := public.f7_impultienda_issue_receipt(
      v_company_id, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency, v_reference);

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
           promo_code = v_promo.code, bonus_months = v_bonus, updated_at = now()
     WHERE sub_key = v_sub.sub_key;

    RETURN jsonb_build_object('result', 'renewed_company', 'company_id', v_company_id, 'period_end', v_end,
                              'bonus_months', v_bonus);
  END IF;

  -- Cliente nuevo: link de alta pagada para que cree su cuenta.
  v_start := v_today;
  v_end := (public.f7_period_end(v_start, v_prod.billing_cycle) + make_interval(months => v_bonus))::date;

  v_receipt := public.f7_impultienda_issue_receipt(
    NULL, v_sub, v_start, v_end, v_paid_on, v_amount, v_currency, v_reference);

  INSERT INTO public.signup_invites (
    plan_type, billing_cycle, plan_paid_from, plan_expires_at, note, created_by,
    amount_gs, meta_reported_at, source, impultienda_sub_key, buyer_email, receipt_id
  ) VALUES (
    v_prod.plan_type, v_prod.billing_cycle, v_start, v_end,
    left('Impultienda #' || COALESCE(_p->>'order_number', '?') || ' · '
         || COALESCE(NULLIF(btrim(COALESCE(_p->>'buyer_name', '')), ''), v_email)
         || COALESCE(' · ' || NULLIF(btrim(COALESCE(_p->>'buyer_phone', '')), ''), '')
         || CASE WHEN v_bonus > 0 THEN ' · ' || v_promo.label ELSE '' END, 300),
    NULL,
    CASE WHEN v_currency = 'PYG' THEN round(v_amount)::integer ELSE NULL END,
    now(), 'impultienda', v_sub.sub_key, v_email, v_receipt
  )
  RETURNING * INTO v_invite;

  UPDATE public.impultienda_subscriptions
     SET invite_id = v_invite.id, current_period_end = v_end, last_paid_on = v_paid_on,
         payments_count = 1, status = 'active', last_event = _p->>'event', last_event_at = now(),
         promo_code = v_promo.code, bonus_months = v_bonus, updated_at = now()
   WHERE sub_key = v_sub.sub_key;

  RETURN jsonb_build_object('result', 'invite_created', 'invite_code', v_invite.code, 'period_end', v_end,
                            'bonus_months', v_bonus);
END;
$$;

REVOKE ALL ON FUNCTION public.impultienda_record_purchase(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.impultienda_record_purchase(jsonb) TO service_role;
