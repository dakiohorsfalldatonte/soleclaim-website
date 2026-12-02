// The verified demo lenders. Shared by the browser and the relayer (no environment lookups here).
//
// To add a lender later:
//   1. Make a new MetaMask account, give it a little Sepolia ETH.
//   2. As the contract owner, call setLender(<its address>, true) in Remix.
//   3. Add an entry below with a new envKey, and add that private key in Vercel as a sensitive
//      environment variable with the same name. Then redeploy.
// A lender without a key in the environment is shown as "not connected" and can't take applications.

export type LenderInfo = {
  id: string;
  name: string;
  short: string;
  /** Server environment variable that holds this lender's Sepolia test key. */
  envKey: string;
  /** Highest loan-to-value this lender accepts (its own off-chain credit policy). */
  maxLtv: number;
  /** Demo interest rate, per year. */
  ratePct: number;
  blurb: string;
};

export const LENDERS: LenderInfo[] = [
  {
    id: "northgate",
    name: "Northgate Capital",
    short: "Northgate",
    envKey: "NORTHGATE_PRIVATE_KEY",
    maxLtv: 0.75,
    ratePct: 9.5,
    blurb: "Bridging and development loans. Lends up to 75% of the property value.",
  },
  {
    id: "elmstreet",
    name: "Elm Street Credit",
    short: "Elm Street",
    envKey: "ELMSTREET_PRIVATE_KEY",
    maxLtv: 0.7,
    ratePct: 8.75,
    blurb: "Asset-backed business lending. Lends up to 70% of the property value.",
  },
];

export const lenderById = (id: string | undefined) => LENDERS.find((l) => l.id === id);

/** Demo-only fingerprint key. Production keeps the key in a hardware vault (v1)
 *  and later splits it 2-of-3 across independent operators (v2). */
export const DEMO_FINGERPRINT_KEY = "soleclaim-demo-key-v1";
