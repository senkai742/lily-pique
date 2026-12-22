This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Cash on Delivery

Checkout accepts Cash on Delivery only. New orders are saved as `payment_method=cod` and `payment_status=unpaid`; no external payment session is created. Online payment endpoints return HTTP 410. VIP membership is paid separately by manual bKash Send Money; customers submit a transaction ID and admins confirm receipt before activation.

Run `supabase/migrations/20261212_cash_on_delivery.sql` once in Supabase SQL Editor to set database defaults for future orders. Historical payment records remain unchanged. RupantorPay credentials are no longer needed and can be removed from your hosting environment.

## VIP Bloom Club

See [the VIP deployment guide](docs/vip-bloom-club.md) for database migration, staff account access, email sign-in settings, membership payments, fulfillment and order priority. Complete those steps before enabling customer registration.

## Manual VIP membership payments

Run `supabase/migrations/20261212_manual_vip_activation.sql` once before deploying. Edit `VIP_BKASH` in `config/vip.ts` to change the recipient or action, then redeploy. The join form remains unavailable if these settings are missing or invalid.

Members submit the ৳1,500 payment transaction ID. Admin → VIP Bloom Club lists pending requests first. Check the actual bKash receipt and amount in your account, re-enter the submitted ID, and confirm payment to activate. User submissions alone never activate benefits. Submitted transaction IDs are unique; duplicate account/phone requests are rejected. Prior membership records remain intact. No gateway credentials or webhook setup are required.

### Customer accounts and order emails

1. In **Supabase → SQL Editor**, run `supabase/migrations/20261215_customer_addresses.sql` once after the existing VIP migrations. It adds private delivery addresses and the delivered-order savings total.
2. In **Resend → API Keys**, create a sending key for the verified `lilypique.com` domain. In **Vercel → Project → Settings → Environment Variables**, set `RESEND_API_KEY` for Production and redeploy. For local email tests, put the key in `.env.local` and restart Next.js.
3. In **My Account**, save contact details and an address. Checkout selects the newest saved address. Test with your own inbox and confirm the order receipt, order status update and VIP activation messages in Resend.

Supabase SMTP still handles sign-up and password reset. The application sends order and membership emails from `noreply@lilypique.com` after a successful change. Missing credentials or delivery failures are logged in the server logs. There is no automatic retry.

### Android admin alerts

1. Run `supabase/migrations/20261216_admin_notifications.sql` in Supabase → SQL Editor after the VIP schema.
2. In Vercel → Project → Settings → Environment Variables, copy `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from the local `.env.local` file into Production. Keep the private key secret. Deploy the updated application. Reuse this pair across deployments.
3. On each Android device, open the production site in Chrome, sign in at `/admin`, then go to Settings → Notifications → Enable notifications → Allow. Tap Send test notification. Check Android and Chrome notification permissions if the alert does not appear.
4. On iPhone or iPad (16.4 or later), open `/admin` in Safari. Choose Share → Add to Home Screen, enable Open as Web App if shown, then tap Add. Launch from the Home Screen, sign in and use Settings → Notifications → Enable notifications → Allow. Send a test notification.

Only enrolled admin devices receive push. The dashboard bell shows each admin’s history whether or not they enable push. Closing a tab or normal session expiry leaves the subscription in place. Sign out or disable notifications on that device to disconnect it. Removing an admin from `admin_users` removes all their subscriptions. Push delivery is best effort. Force-stopping Chrome, battery restrictions, offline devices and disabled notifications can delay or prevent it.

### Admin management

1. In **Supabase → SQL Editor**, run `supabase/migrations/20261218_direct_admin_accounts.sql` once, even if you ran the previous admin migration. This disables old invitations and customer promotion. The sole existing admin becomes owner automatically.
2. If you have multiple admins, replace the email below with the intended existing admin’s verified email and run this once. Check that it returns one row.

```sql
update public.admin_users a set is_owner = true
from auth.users u
where a.user_id = u.id and u.email_confirmed_at is not null
  and lower(u.email) = lower('OWNER_EMAIL_HERE')
  and not exists (select 1 from public.admin_users where is_owner)
returning a.user_id;
```

3. Deploy and go to **Admin → Settings → Admin management → Add admin**. Enter a new email address and password. Share the credentials privately. The new admin can sign in immediately at /admin.
4. **Remove admin** revokes dashboard access and staff alerts while preserving the login account. The owner cannot be removed from Settings.

### AIUBian Offer

1. In Supabase → SQL Editor run `supabase/migrations/20261222_aiubian_offer.sql` before deploying.
2. In Vercel → Project → Settings → Environment Variables set `CRON_SECRET` using `openssl rand -hex 32`. Check `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY` for private storage and customer email.
3. Redeploy and check Vercel Cron Jobs for `/api/aiub/cleanup`. Daily cleanup removes uploads older than seven days. Review normally removes them immediately.
4. Under Admin → Orders review the full card against the order and ID number. Request a clearer photo if needed. Share any fallback response link only with the customer. Links expire after seven days and resending invalidates the previous link. Verify the original ID at pickup.
