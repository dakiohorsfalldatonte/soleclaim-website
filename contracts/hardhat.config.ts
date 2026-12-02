import type { HardhatUserConfig } from "hardhat/config";
import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";

// Local testing only. Deployment to Sepolia is done by the team from Remix with
// MetaMask (see ../docs/DEPLOY-REMIX.md), so no private keys or RPC secrets live here.
const config: HardhatUserConfig = {
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    version: "0.8.28",
    settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } },
  },
};

export default config;
