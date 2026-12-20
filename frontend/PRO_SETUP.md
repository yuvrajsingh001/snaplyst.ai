# Snaplyst Pro setup

Free accounts can create 100 products per UTC calendar month. Deletion does not restore a slot. Pro accounts have unlimited product creation while paid access is active. The migration in supabase/migrations/20261221000100_snaplyst_pro.sql is already applied to live Snaplyst. Apply it to any new Supabase environment before deploying.

## Server configuration

Keep NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY configured. Set the following private environment variables in the hosting dashboard or frontend/.env.local for local development. Never commit secrets or give them a NEXT_PUBLIC_ prefix.

- APP_URL — canonical app origin, including https for production
- SUPABASE_SERVICE_ROLE_KEY — from the same Supabase project
- STRIPE_SECRET_KEY — use test mode first
- STRIPE_PRICE_ID — active recurring price for A$29.00 every month
- STRIPE_WEBHOOK_SECRET — signing secret for the endpoint below
- GEMINI_API_KEY — Google Gemini API key with Search grounding available
- GEMINI_MODEL — optional model override with image and Google Search support

## Activation and verification

1. Configure [Stripe Checkout](https://docs.stripe.com/billing/subscriptions/checkout) and enable subscription cancellation in the Stripe customer portal.
2. Register [Stripe webhooks](https://docs.stripe.com/webhooks) at APP_URL/api/billing/webhook for checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid and invoice.payment_failed. Keep keys, price and endpoint in the same Stripe mode.
3. Restart or redeploy the frontend. Checkout stays disabled until both billing and AI are configured.
4. In an isolated test environment, sign in, open Pro and complete test checkout. Confirm unlimited access after refresh and verify portal cancellation and expiry.
5. Upload a product with AI enabled. Snaplyst sends a reduced cover photo to [Gemini](https://ai.google.dev/gemini-api/docs/image-understanding) and requests [Google Search](https://ai.google.dev/gemini-api/docs/google-search) comparisons. Review the draft and source links. An unmatched photo should yield a visual title and description without a price. Disable AI before uploading to skip this processing.
6. Switch to production credentials and the live price and webhook secret together, then redeploy.
