<p align="center"><img src="brand/soleclaim-mark-512.png" width="120" alt="SoleClaim"></p>

# SoleClaim: One asset. One claim.

**Live site: https://soleclaim.vercel.app** (Sepolia testnet demo)

Website and testnet demo for **SoleClaim**, a neutral register on a public blockchain that stops the same
collateral from being pledged to two lenders. IB99W0 Blockchain & DLT, Warwick Business School, Group 5.

> **Testnet demo.** Runs on the Ethereum **Sepolia** test network. No real money, and every company in the demo is
> fictional. Real cases mentioned on the site (Tricolor, First Brands, MFS) are alleged.

## What's here

| Folder | What it is | Status |
|---|---|---|
| [`contracts/`](contracts) | `SoleClaimRegistry.sol` plus Hardhat tests. Live on Sepolia at `0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb`, source verified (Sourcify exact match, Blockscout) | Done, 17 tests passing |
| [`docs/DEPLOY-REMIX.md`](docs/DEPLOY-REMIX.md) | Step-by-step Sepolia deployment with Remix + MetaMask | Ready for the team |
| [`brand/`](brand) | Logo mark as SVG (dark and light backgrounds) and PNG | Done |
| [`planning/`](planning) | Website plan and competitor research | Done |
| [`web/`](web) | The website (Vite + React + viem). All eight pages done | Done, tested on a local chain |
| [`web/api/`](web/api) | Demo relayer (Vercel Functions): plays the two lenders and sends their transactions | Done, tested on a local chain |
| [`docs/VERCEL-SETUP.md`](docs/VERCEL-SETUP.md) | Putting the site live on Vercel, with the secrets the relayer needs | Ready for the team |

## Run the website locally

```bash
cd web
npm install
npm run dev        # http://localhost:5173
```

Once the contract is deployed, put its address in `web/.env.local` (see `web/.env.example`) or in Vercel's
environment variables as `VITE_CONTRACT_ADDRESS`. The live card on the home page then shows the real register counts.

## The contract in one paragraph

A lender calls `registerPledge` with a keyed **fingerprint** of the registered charge (Land Registry title + charge
date) and the borrower's **signed consent** (EIP-712). Three checks: is the caller an approved lender, did the
borrower sign this exact pledge, is the fingerprint unused? If all pass, the pledge is **sealed**. If the fingerprint
is already pledged, nothing is sealed and a permanent `DoublePledgeAttempt` record carrying the borrower's signature
is written instead. Pledges are released only by fixed routes: the holding lender, a borrower request with a 10-day
objection window, or refinancing in one step. No upgrade function and no delete function.

## Run the tests

```bash
cd contracts
npm install
npm test
```

Solidity 0.8.28 (EVM `cancun`), OpenZeppelin Contracts 5.7.0, Hardhat 3, viem.

## Links

- Website plan: `planning/website-plan.html`
- Competitor research: `planning/competitor-research.html`

Built with AI assistance (Claude, Anthropic). Include it in the group's AI use declaration.
