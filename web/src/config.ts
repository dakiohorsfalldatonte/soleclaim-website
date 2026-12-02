// Site-wide configuration.

// "sepolia" in production. "local" points at a Hardhat node through the dev server's /rpc proxy,
// used only to test the demo against a local chain.
export const CHAIN_NAME: "sepolia" | "local" = import.meta.env.VITE_CHAIN === "local" ? "local" : "sepolia";

// The SoleClaimRegistry deployed by Group 5 on Sepolia (2 Dec 2026, block 12,256,865). Public information.
// VITE_CONTRACT_ADDRESS overrides it (for example after a redeploy, or for a local test chain).
export const SEPOLIA_CONTRACT = "0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb";
export const CONTRACT_ADDRESS = ((import.meta.env.VITE_CONTRACT_ADDRESS ?? "").trim() ||
  (CHAIN_NAME === "sepolia" ? SEPOLIA_CONTRACT : "")) as string;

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
