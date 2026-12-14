BEGIN;
ALTER TABLE public.vip_memberships
  ADD COLUMN submitted_transaction_id text,
  ADD COLUMN reviewed_by uuid REFERENCES auth.users(id);
-- Prevent case variations from reusing a submitted or historical transaction.
UPDATE public.vip_memberships SET submitted_transaction_id = upper(trim(payment_transaction_id))
WHERE payment_transaction_id IS NOT NULL;
CREATE UNIQUE INDEX vip_submitted_transaction_unique
  ON public.vip_memberships (upper(submitted_transaction_id));
COMMIT;
