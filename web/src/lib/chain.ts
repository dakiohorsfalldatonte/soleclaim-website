import { createPublicClient, fallback, http, isAddress, type Address } from "viem";
import { hardhat, sepolia } from "viem/chains";
import { CHAIN_NAME, CONTRACT_ADDRESS, EXPLORER, RPC_URLS } from "../config";
import { registryAbi } from "./abi";

export const isLocal = CHAIN_NAME === "local";
export const chain = isLocal ? hardhat : sepolia;

export const publicClient = createPublicClient({
  chain,
  pollingInterval: isLocal ? 500 : 3_000,
  transport: isLocal
    ? http(`${typeof window === "undefined" ? "http://127.0.0.1:5173" : window.location.origin}/rpc`)
    : fallback(RPC_URLS.map((url) => http(url, { timeout: 8_000, retryCount: 1 }))),
});

export const contractAddress: Address | null = isAddress(CONTRACT_ADDRESS) ? (CONTRACT_ADDRESS as Address) : null;

export const networkLabel = isLocal ? "Local test chain" : "Sepolia";

export const explorer = {
  address: (a: string) => (isLocal ? undefined : `${EXPLORER}/address/${a}`),
  tx: (h: string) => (isLocal ? undefined : `${EXPLORER}/tx/${h}`),
  block: (n: bigint | number) => (isLocal ? undefined : `${EXPLORER}/block/${n.toString()}`),
};

export function shortHex(h: string, head = 6, tail = 4) {
  return h.length <= head + tail + 2 ? h : `${h.slice(0, head + 2)}…${h.slice(-tail)}`;
}

export type RegistryTotals = { sealed: bigint; attempts: bigint; released: bigint };

export async function readTotals(address: Address): Promise<RegistryTotals> {
  const [sealed, attempts, released] = await Promise.all([
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalSealed" }),
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalAttempts" }),
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalReleased" }),
  ]);
  return { sealed, attempts, released };
}
