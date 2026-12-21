-- Devoluciones con Stripe: referencia, monto y fecha
alter table public.payments add column if not exists refund_ref text, add column if not exists refund_amount numeric, add column if not exists refunded_at timestamptz;
