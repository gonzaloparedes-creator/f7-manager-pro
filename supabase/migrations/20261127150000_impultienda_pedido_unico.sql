-- Un pedido de Impultienda = una sola suscripción en F7.
-- La compra puede entrar por order.approved (clave = subscription_id o 'order:' + order_id) o,
-- de respaldo, por subscription.activated (clave = subscription_id). Si los dos llegaran a la
-- vez, este índice hace fallar al segundo (se reintenta y ahí ya encuentra el primero), así un
-- mismo pago nunca renueva el plan dos veces.
CREATE UNIQUE INDEX IF NOT EXISTS uq_impultienda_subs_order_id
  ON public.impultienda_subscriptions (order_id)
  WHERE order_id IS NOT NULL AND order_id <> '';
