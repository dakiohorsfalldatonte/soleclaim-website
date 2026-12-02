# Putting the website live on Vercel

## How it is deployed now (2 Dec 2026)

Live at **https://soleclaim.vercel.app** (Vercel project `soleclaim`). It is deployed from this PC with the Vercel CLI, not from GitHub, so a push does **not** redeploy by itself. To redeploy after a change:

```bash
cd web
npx vercel@65.17.0 deploy --prod --yes   # in PowerShell use npx.cmd
```

The two lender keys are stored in the project as Sensitive production variables. `web/.vercelignore` keeps local `.env*` files out of every upload.

### Borrow page and lender dashboard

`/borrow` lets the audience apply for demo loans from their phones; `/dashboard` (team password) shows what each
lender sees, live, for the big screen. They need two more things in the Vercel project:

1. **Storage:** Vercel → project `soleclaim` → **Storage → Create Database → Upstash for Redis** (free plan) → connect it
   to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Company names, addresses and values live here,
   never on-chain.
2. **Team password:** a Sensitive production variable `DASHBOARD_PASSWORD`.

Redeploy after either change. To add a lender later, follow the steps at the top of `web/src/content/lenders.ts`.

The rest of this guide describes the alternative: importing the repo in Vercel's website.

Do this after the contract is deployed on Sepolia ([DEPLOY-REMIX.md](DEPLOY-REMIX.md)). About 10 minutes.
The site is a static Vite app plus three small serverless functions in `web/api/` (the demo relayer).

## 1. Import the private repo

1. Sign in at <https://vercel.com> and choose **Add New… → Project**.
2. Connect GitHub if asked, and give Vercel access to **`dakiohorsfalldatonte/soleclaim-website`** only.
3. Import it with these settings:
   - **Root Directory:** `web`
   - **Framework Preset:** Vite (detected automatically)
   - Build command `npm run build`, output `dist` (the defaults)

## 2. Environment variables

In **Settings → Environment Variables**, add these for *Production* (and *Preview* if you want preview links to
work too):

| Name | Value | Secret? |
|---|---|---|
| `VITE_CONTRACT_ADDRESS` | Optional. The site already defaults to Group 5's deployment `0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb`; set this only after a redeploy | No, it's public |
| `CONTRACT_ADDRESS` | Optional, same as above, for the relayer | No |
| `NORTHGATE_PRIVATE_KEY` | Private key of the `SC Northgate` MetaMask account | **Yes: tick "Sensitive"** |
| `ELMSTREET_PRIVATE_KEY` | Private key of the `SC Elm Street` MetaMask account | **Yes: tick "Sensitive"** |
| `VITE_DECK_TX` | Your page-11 submission transaction hash (after 5–7 Dec). Fills in **Verify our deck** | No, it's public |
| `SEPOLIA_RPC_URL` | Recommended. A Sepolia RPC with full history, e.g. a free Alchemy or Infura key. Public nodes forget transactions older than about a week, so this keeps **Verify our deck** working through marking | Treat as secret |
| `RPC_URL` | Optional. A private RPC for the relayer if the public one is slow | Treat as secret |

To copy a key from MetaMask: select the account → ⋮ → **Account details** → **Show private key**. Only ever do this
for the two demo lender accounts, which hold Sepolia test ETH and nothing else. Paste the key straight into Vercel,
never into chat, email, or any file in this repo.

The public register reads the contract's own storage, so it keeps working for as long as Sepolia runs, with no indexer.

Leave `VITE_CHAIN` and `CHAIN` **unset** in Vercel. (They are only for local testing against a Hardhat node.)

## 3. Deploy and check

1. Click **Deploy** (or **Redeploy** after adding the variables, since `VITE_` values are baked in at build time).
2. Open `https://<your-project>.vercel.app/api/status`. You should see `"configured": true, "ready": true` and both
   lenders with `"approved": true`.
3. Open the site's **Live demo** page and run all four steps. Each transaction links to Sepolia Etherscan.

## 4. Before 10 December

- Top up `SC Northgate` and `SC Elm Street` if their balance (shown in `/api/status`) drops below about 0.01 ETH.
  Below 0.002 ETH the demo pauses itself and says so.
- The relayer limits each visitor to 12 transactions per 10 minutes (about four full runs). This limit is per
  server instance, so it's a brake, not a wall.
- To change anything, push to `main` and Vercel redeploys automatically.

## Testing locally without Sepolia

`web/.env.local` (git-ignored) can point the site at a local Hardhat node:

```bash
cd contracts && npx hardhat node                 # terminal 1
cd contracts && npx hardhat build && node scripts/deploy-local.mjs   # terminal 2: prints the local address
cd web && npm run dev                             # with VITE_CHAIN=local and CHAIN=local in .env.local
```
