# Snaplyst

[![CI](https://github.com/yuvrajsingh001/snaplyst.ai/actions/workflows/ci.yml/badge.svg)](https://github.com/yuvrajsingh001/snaplyst.ai/actions/workflows/ci.yml)

**One set of photos. A listing for every marketplace.**

Snaplyst helps resellers turn product photos into listings for Depop, Shopify, eBay and Facebook Marketplace. Edit each item once, adjust the details for each channel and download the files you need to list it.

[Open Snaplyst](https://snaplyst-ai.vercel.app) · [Try the browser demo](https://snaplyst-ai.vercel.app/demo) · [Set up locally](#local-development)

## From camera roll to listing

1. **Upload your photos.** Start with an empty workspace. Group multiple angles of the same item into one product.
2. **Edit the photos.** Adjust lighting, crop the frame and choose a cover image.
3. **Tailor each listing.** Keep shared product details together and override titles, prices and marketplace fields for individual channels.
4. **Export and review.** Select products, download a CSV and finish publishing on the marketplace. Use Analytics to review inventory and channel mix.

| Marketplace | Export |
| --- | --- |
| Depop | CSV based on the bundled Depop template |
| Shopify | Product CSV with additional rows for gallery photos |
| eBay | Draft CSV with category ID and listing format |
| Facebook Marketplace | Listing worksheet with location and delivery details for manual entry |

Snaplyst does not publish directly to marketplace accounts. Review prices, categories and photo links before importing or posting.

## Plans

| Feature | Free | Pro |
| --- | --- | --- |
| Monthly price | A$0 | A$29 |
| New products per month | 100 | Unlimited |
| Photo editing and marketplace exports | Included | Included |
| Optional AI listing drafts and price suggestions | — | Included |

Free usage resets on the first day of each month at 00:00 UTC. Multiple photos in one product count once. Deleting a product does not restore a slot.

**Pro availability** depends on the deployment. Checkout requires Stripe and Gemini configuration. With AI enabled, Snaplyst sends a reduced cover photo to Google Gemini and searches for comparable items. If no reliable match is found, it drafts a title and description from the photo and leaves the price for you to set. You can disable AI before uploading.

## Local development

Use Node.js 20+, pnpm 10.20 and a dedicated development Supabase project. The frontend uses Next.js, React and TypeScript.

1. Follow the [Supabase setup guide](SUPABASE_SETUP.md) and [database guide](DATABASE_MIGRATION.md). Apply the [SQL migrations](supabase/migrations) in filename order to your development database.
2. Create an untracked file at `frontend/.env.local` with your project's public values.

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   ```

3. Start the frontend from the repository root.

   ```sh
   cd frontend
   pnpm install --frozen-lockfile
   pnpm dev
   ```

Open [localhost:3000](http://localhost:3000). Use [/demo](http://localhost:3000/demo) to explore the workflow with browser-local data.

### Optional services

- [Background removal](backend/README.md) runs in a separate Python service using FastAPI and rembg.
- [Pro setup](frontend/PRO_SETUP.md) covers Stripe Checkout, subscription webhooks and Gemini. Use Stripe test mode during development.

Keep service-role credentials, webhook secrets and private API keys on the server. Never prefix them with `NEXT_PUBLIC_`. Use synthetic product photos and redact account details when sharing logs or screenshots.

## Verification

Run each block from the repository root. For the backend, activate a Python 3.11 virtual environment first.

```sh
cd frontend
pnpm lint
pnpm test
pnpm exec tsc --noEmit
pnpm build
```

```sh
cd backend
python -m pip install -r requirements-dev.txt
ruff check .
pytest
```

See the [developer workflow](DEVELOPER_WORKFLOW.md) for request paths and the [deployment guide](DEPLOYMENT.md) for hosting instructions.
