// Site-wide configuration. The contract address is set once the team deploys
// (Vercel env var VITE_CONTRACT_ADDRESS, or a local .env.local file). Until then the
// site shows an "awaiting deployment" state instead of made-up numbers.
export const CONTRACT_ADDRESS = (import.meta.env.VITE_CONTRACT_ADDRESS ?? "").trim();

// "sepolia" in production. "local" points at a Hardhat node through the dev server's /rpc proxy,
// used only to test the demo before the Sepolia contract exists.
export const CHAIN_NAME: "sepolia" | "local" = import.meta.env.VITE_CHAIN === "local" ? "local" : "sepolia";

export const EXPLORER = "https://sepolia.etherscan.io";

// Public Sepolia RPCs, tried in order. All three allow browser requests (checked 2 Dec 2026).
export const RPC_URLS = [
  "https://ethereum-sepolia-rpc.publicnode.com",
  "https://1rpc.io/sepolia",
  "https://sepolia.rpc.thirdweb.com",
];

// Demo-only fingerprint key. Production keeps the key in a hardware vault (v1)
// and later splits it 2-of-3 across independent operators (v2).
export const DEMO_FINGERPRINT_KEY = "soleclaim-demo-key-v1";
