# Run your own copy

MDDEX is MIT-licensed: you may copy it, change it and run your own site. The game content in `catalog/` and some images in `public/` are not covered by that licence; see [NOTICE.md](../NOTICE.md).

## Locally

```sh
npm ci
npm run setup
npm run dev
```

That is a complete working site on your computer, using your copy of the catalog. Nothing else is required.

## On the internet

The site runs on [Cloudflare Workers](https://workers.cloudflare.com); the free plan is enough to start. You need a Cloudflare account. An AI agent can do these steps for you: ask it to "deploy my fork of MDDEX to my own Cloudflare account following docs/run-your-own.md".

1. **Fork** the repository on GitHub and clone your fork.
2. **Edit `wrangler.jsonc`** — it currently describes the original site:
   - change `name` to your own Worker name;
   - remove `account_id` (Wrangler will use the account you log in with);
   - replace the two `routes` with your own domain, or delete `routes` and set `"workers_dev": true` to get a free `*.workers.dev` address;
   - create your own database with `npx wrangler d1 create <name>` and put its name and id under `d1_databases`;
   - create a rate-limit namespace id of your choice under `ratelimits`, and set `COMMUNITY_EMAIL_FROM` to an address on a domain you control.
3. **Create the tables**: `npx wrangler d1 migrations apply <name> --remote`.
4. **Catalog**: the simplest option is to keep reading the original published catalog (the default). To serve your own, publish the output of `npm run catalog:build` (the `.catalog/` folder) to any public static host or R2 bucket with CORS enabled, and set `VITE_CONTENT_BASE_URL` to its address when building. `tools/catalog/publish.mjs` uploads to an R2 bucket.
5. **Deploy**: `npm run deploy`.
6. Optional: community builds need email verification through [Resend](https://resend.com) — `npx wrangler secret put RESEND_API_KEY`. Without it, publishing community builds stays disabled; everything else works.

Also update the site address in `src/features/seo/metadata.ts` and `public/robots.txt`, the name and logo if you want your own identity, and the support and repository links in `README.md` and `src/components/AppFooter.tsx`.

Changes you make in your copy that would help everyone are welcome back as pull requests.
