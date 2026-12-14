# Customer password authentication

The `/account` page supports sign-in and account creation with email and password. Supabase Auth stores and verifies passwords; app tables never store passwords. `/account/forgot-password` requests a recovery email and `/account/reset-password` updates the authenticated user's password. Existing email-link accounts use Forgot password to set a password on their existing user ID, preserving membership and orders.

## Supabase deployment setup

1. Enable the Email provider, allow new signups and keep email confirmation enabled. Set minimum password length to at least 8 in Auth settings (the UI also enforces 8 for new passwords). Configure stronger password requirements and rate limits as needed.
2. Set Site URL to `https://lilypique.com` without a trailing slash. Configure localhost separately when testing locally. The supplied email templates use Site URL, so emails always target that configured site.
3. Add `https://lilypique.com/auth/callback` and `https://lilypique.com/auth/callback?type=recovery` to allowed redirect URLs. Add the equivalent localhost URLs for development.
4. Under Authentication → Email Templates → Reset Password, set subject to `Reset your LilyPique password` and paste `supabase/templates/reset-password.html` as the body.
5. Under Confirm signup, set subject to `Confirm your LilyPique account` and paste `supabase/templates/confirm-signup.html` as the body.
6. Configure production SMTP with your email provider, a verified sender/domain and sender name `LilyPique`. Supabase sends the emails; committing HTML files does not update hosted email templates. Disable email-provider link tracking if it alters authentication links.

Templates send a single-use token hash to `/auth/callback`. The server verifies the token before establishing a session and sends recovery users to the reset form. Default PKCE confirmation URLs are also supported. Callback redirects use fixed local destinations, never arbitrary URL parameters.

## Validation

Run `node tests/auth.test.cjs`, `node tests/vip.test.cjs` and `npx tsc --noEmit`. On the deployed site, test signup confirmation, correct/incorrect password sign-in, password reset on another browser, expired/reused reset links and an existing VIP account after setting a password. Local checks do not verify SMTP delivery or hosted Supabase configuration.
