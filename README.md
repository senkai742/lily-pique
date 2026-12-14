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

See [the VIP deployment guide](docs/vip-bloom-club.md) for database migration, staff account access, email sign-in settings, membership payments, fulfillment and early-access controls. Complete those steps before enabling customer registration.

## Manual VIP membership payments

Run `supabase/migrations/20261212_manual_vip_activation.sql` once before deploying. Set `VIP_BKASH_NUMBER=01339511209` and `VIP_BKASH_ACTION=send_money` on the server. The join form remains unavailable if these settings are missing or invalid.

Members submit the ৳1,500 payment transaction ID. Admin → VIP Bloom Club lists pending requests first. Check the actual bKash receipt and amount in your account, re-enter the submitted ID, and confirm payment to activate. User submissions alone never activate benefits. Submitted transaction IDs are unique; duplicate account/phone requests are rejected. Prior membership records remain intact. No gateway credentials or webhook setup are required.
