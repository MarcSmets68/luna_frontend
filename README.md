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

To open the dev server from another machine on your network, add the hostnames
or IP addresses you use to open it to `.env.local` on the machine running Next.js:

```dotenv
NEXT_DEV_ALLOWED_ORIGINS=192.168.145.81,lh-bart
```

Use a comma-separated list without schemes, ports, or paths, and restart the dev
server after changing it. `localhost` and `127.0.0.1` are always allowed. This
setting only affects development.

### Backendomgeving

`API_BASE_URL` is de server-side URL van de TEST-PASOE (MarcTest, LunaNew op
databasepoort 4500). Laat `API_BASE_URL_PRODUCTION` leeg om uitsluitend TEST
aan te bieden. Wanneer die optionele server-side variabele naar een afzonderlijke,
goedgekeurde productie-PASOE wijst, kan de gebruiker bij het inloggen PRODUCTIE
kiezen en bevestigen. Beide waarden zijn HTTP-basis-URL's die op `/web`
eindigen, geen databasepoorten. Meld je af om van omgeving te wisselen.

Work-floor reservation scanning and confirmation on `/npp/reservaties/[bonnr]`
are off by default. Set `NEXT_PUBLIC_NPP_RESERVATIE_WRITES_ENABLED=true` at
build time and connect only to an approved LunaNew 4500 test PASOE with the
backend flag enabled. Scanning alone does not book anything.

For the read-only Lakorders trial, run the development server with
`LAKORDER_OPVOLGING=1` and `API_BASE_URL` set to the test PASOE API base
ending in `/web`. Open `/lakproduktie/opvolging` after signing in. The
trial is disabled outside development; its fixtures are only used by tests.

### Voorraad: Aanvulling nakijken

Set the server-side `LUNA_AANVULLING_PILOT_GROEP` (article group) and
`LUNA_AANVULLING_PILOT_LEVNR` (positive integer supplier number) to enable
the pilot. On the test deployment, `API_BASE_URL` must point to the Luna
test PASOE API. If the pilot scope is missing or invalid, the worklist shows
“Pilot niet geconfigureerd” and makes no inventory request.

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
