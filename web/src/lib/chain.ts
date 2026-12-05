import { createPublicClient, fallback, http, type Address } from "viem";
import { hardhat, sepolia } from "viem/chains";
import { RPC_URLS } from "../config";
import { registryAbi } from "./abi";
import { isLocal } from "./net";

export { contractAddress, explorer, isLocal, networkLabel, shortHex } from "./net";
export const chain = isLocal ? hardhat : sepolia;

export const publicClient = createPublicClient({
  chain,
  pollingInterval: isLocal ? 500 : 3_000,
  transport: isLocal
    ? http(`${typeof window === "undefined" ? "http://127.0.0.1:5173" : window.location.origin}/rpc`)
    : fallback(RPC_URLS.map((url) => http(url, { timeout: 8_000, retryCount: 1 }))),
});

export type RegistryTotals = { sealed: bigint; attempts: bigint; released: bigint };

export async function readTotals(address: Address): Promise<RegistryTotals> {
  const [sealed, attempts, released] = await Promise.all([
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalSealed" }),
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalAttempts" }),
    publicClient.readContract({ address, abi: registryAbi, functionName: "totalReleased" }),
  ]);
  return { sealed, attempts, released };
}

export type HistoryRecord = {
  index: number;
  kind: "Sealed" | "DoublePledgeAttempt" | "Released";
  at: number;
  lender: Address;
  borrower: Address;
  fingerprint: `0x${string}`;
};
const KINDS = ["Sealed", "DoublePledgeAttempt", "Released"] as const;

/** Read up to `count` history entries ending before `end` (exclusive), newest first. */
export async function readHistory(address: Address, end?: number, count = 25) {
  const length = Number(await publicClient.readContract({ address, abi: registryAbi, functionName: "historyLength" }));
  const stop = Math.min(end ?? length, length);
  const start = Math.max(0, stop - count);
  if (stop <= start) return { length, records: [] as HistoryRecord[], start };
  const page = await publicClient.readContract({
    address,
    abi: registryAbi,
    functionName: "getHistory",
    args: [BigInt(start), BigInt(stop - start)],
  });
  const records: HistoryRecord[] = page.map((r, i) => ({
    index: start + i,
    kind: KINDS[r.kind] ?? "Sealed",
    at: Number(r.at),
    lender: r.lender,
    borrower: r.borrower,
    fingerprint: r.fingerprint,
  }));
  return { length, records: records.reverse(), start };
}

export async function chargesOnTitle(address: Address, softFingerprint: `0x${string}`) {
  return publicClient.readContract({ address, abi: registryAbi, functionName: "chargesOnTitle", args: [softFingerprint] });
}
