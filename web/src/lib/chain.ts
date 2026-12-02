import { createPublicClient, fallback, http, isAddress, type Address } from "viem";
import { sepolia } from "viem/chains";
import { CONTRACT_ADDRESS, EXPLORER, RPC_URLS } from "../config";
import { registryAbi } from "./abi";

export const publicClient = createPublicClient({
  chain: sepolia,
  transport: fallback(RPC_URLS.map((url) => http(url, { timeout: 8_000, retryCount: 1 }))),
});

export const contractAddress: Address | null = isAddress(CONTRACT_ADDRESS) ? (CONTRACT_ADDRESS as Address) : null;

export const explorer = {
  address: (a: string) => `${EXPLORER}/address/${a}`,
  tx: (h: string) => `${EXPLORER}/tx/${h}`,
  block: (n: bigint | number) => `${EXPLORER}/block/${n.toString()}`,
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
