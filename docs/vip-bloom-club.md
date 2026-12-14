# VIP Bloom Club deployment

## Database and admin access

Apply migrations in filename order, including `20261117_add_nagad_payments.sql` and `20261117_vip_bloom_club.sql`, before deploying the new app. The VIP migration adds membership records, customer-linked orders, fulfillment fields, order priority and customer-safe row-level security.

**Before enabling customer registration**, run this in the Supabase SQL Editor for the first owner account on a new installation, using its verified email before the admin management migration:

```sql
INSERT INTO public.admin_users (user_id)
SELECT id FROM auth.users WHERE lower(email) = lower('YOUR_ADMIN_EMAIL') AND email_confirmed_at IS NOT NULL
ON CONFLICT DO NOTHING;
```

Only these explicitly listed users can access admin pages, manage products or edit orders. Existing staff accounts keep their passwords. Use [Admin management](../README.md#admin-management) to invite, promote or remove staff after setup. This replaces the previous assumption that every authenticated user is staff.

Do not roll back just the application after opening customer signups: the old app assumes all authenticated users are admins. Keep the new database restrictions and admin checks in place.

## Supabase Auth

- Enable email authentication and new-user registration; configure production SMTP and appropriate auth rate limits.
- Set the Supabase Site URL to the public HTTPS website address.
- Add `https://YOUR_DOMAIN/auth/callback` to allowed redirect URLs (and localhost for development).
- Customer sign-in uses email and password. Follow `docs/customer-auth.md` to configure confirmation/reset templates, SMTP and password security. Existing email-link users can set a password through Forgot password without losing their membership.
- The registered Bangladesh phone number is normalized and uniquely bound to the membership. It is a contact number, **not SMS-verified**. Account access is verified through email; no SMS provider is configured.

## Payments

Checkout accepts Cash on Delivery only. New orders are unpaid until collected. Run `20261212_cash_on_delivery.sql` once to update future order defaults. Historical order and membership payment records remain intact.

RupantorPay has been removed. Provider callbacks remain disabled. New memberships use manual bKash payment: configure `VIP_BKASH` in `config/vip.ts` and redeploy, and apply 20261212_manual_vip_activation.sql. Customers submit their transaction IDs; admins check actual receipt of the full fee, re-enter the matching ID, and activate from VIP Bloom Club. Pending legacy registrations without submitted IDs require support. Existing active members retain benefits.

## Member benefits

- 15% off all product subtotals when signed in as an active member, rounded to two decimals. No discount on delivery or membership fees. Server prices and membership status override browser input; stale checkout totals must be refreshed.
- Full delivery charges: ৳190 inside Dhaka / ৳350 outside Dhaka. Inside Dhaka delivery is free on product subtotals over ৳2,500 after discounts.
- VIP orders have a priority badge in admin, a complimentary note-card message and an optional preferred delivery time. Times require manual confirmation and are subject to availability; this release does not reserve slot capacity.
- Delivery date must be at least four Bangladesh calendar days ahead, enforced on client and server for every order.
- Apply `20261214_vip_order_priority.sql` to make all active products available to everyone. Pending VIP orders appear before standard pending orders, oldest first within each group.
- Customers see membership status and recent account-linked orders in My Account. Guest orders remain supported and are not retroactively claimed by phone/email matching.
- Orders are payable in full on delivery.

## Verification

```sh
node tests/vip.test.cjs
npx tsc --noEmit
```

For an isolated PostgreSQL migration/RLS check without connecting to Supabase:

```sh
npm install --prefix /tmp/lily-vip-db-check --no-audit --no-fund @electric-sql/pglite
NODE_PATH=/tmp/lily-vip-db-check/node_modules node tests/vip-rls.cjs
```

This creates an in-memory PostgreSQL database, applies the actual order/payment/VIP migrations against a minimal catalog fixture, and checks anonymous, pending-member, active-member, other-customer and admin access. It also tests direct database and storage mutations against the previous broad authenticated policies. It does not change production data.

Before launch, verify guest and member COD checkout, order confirmation and cart clearing, account sign-in, admin access restrictions, delivery and discount totals, and fulfillment details. Local tests mock Supabase; they do not prove live database or email behavior.
