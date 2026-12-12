-- Change only future order defaults; preserve historical payment records.
ALTER TABLE public.orders
  ALTER COLUMN payment_method SET DEFAULT 'cod',
  ALTER COLUMN payment_status SET DEFAULT 'unpaid';
