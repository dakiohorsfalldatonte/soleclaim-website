// Deploys SoleClaimRegistry to a LOCAL Hardhat node (http://127.0.0.1:8545) for testing the website
// before the Sepolia deployment exists. Uses Hardhat's built-in development accounts, whose keys are
// public and well known: never use them on a real network.
// Usage: npx hardhat build && node scripts/deploy-local.mjs
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hardhat } from "viem/chains";

const HARDHAT_KEYS = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // #0 owner
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // #1 Northgate
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", // #2 Elm Street
];
const [owner, northgate, elm] = HARDHAT_KEYS.map((k) => privateKeyToAccount(k));
const artifact = JSON.parse(readFileSync(new URL("../artifacts/contracts/SoleClaimRegistry.sol/SoleClaimRegistry.json", import.meta.url)));

const transport = http("http://127.0.0.1:8545");
const wallet = createWalletClient({ chain: hardhat, transport, account: owner });
const pub = createPublicClient({ chain: hardhat, transport });

const hash = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [[northgate.address, elm.address]] });
const { contractAddress } = await pub.waitForTransactionReceipt({ hash });
console.log(JSON.stringify({ contractAddress, northgate: northgate.address, elmstreet: elm.address }));
