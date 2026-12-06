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

// Where anyone can read the verified source of the Sepolia deployment (checked 2 Dec 2026:
// Etherscan exact match; Sourcify exact match; Blockscout fully verified). Only shown when the site uses that deployment.
export const VERIFIED_SOURCE =
  CONTRACT_ADDRESS.toLowerCase() === SEPOLIA_CONTRACT
    ? {
        etherscan: "https://sepolia.etherscan.io/address/0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb#code",
        sourcify: "https://repo.sourcify.dev/11155111/0x8AE8ED66F79Ca5A8668B34760a6B279B82b480CB",
        blockscout: "https://eth-sepolia.blockscout.com/address/0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb?tab=contract",
      }
    : null;

// Public Sepolia RPCs. The live numbers ask them all at once; signing pages try them in order.
// Both allow browser requests and batched calls (checked 7 Dec 2026: publicnode ~60 ms, thirdweb ~1 s).
// 1rpc.io was dropped: it hung for 9 s or rejected batched calls.
export const RPC_URLS = ["https://ethereum-sepolia-rpc.publicnode.com", "https://sepolia.rpc.thirdweb.com"];

// Demo-only fingerprint key (kept with the lender list so the relayer can share it).
export { DEMO_FINGERPRINT_KEY } from "./content/lenders";
