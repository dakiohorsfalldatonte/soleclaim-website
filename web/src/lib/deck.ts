// "Verify our deck": compares a PDF's SHA-256 with Group 5's page-11 submission to the course's
// SubmissionLog contract on Ethereum Sepolia (Week 8 workshop). Always reads Sepolia, even when the
// rest of the site is pointed at a local test chain.
import { createPublicClient, decodeEventLog, fallback, http, isHex, parseAbi, type Hex, type Log } from "viem";
import { sepolia } from "viem/chains";
import { RPC_URLS } from "../config";

export const INSTRUCTOR_CONTRACT = "0x8b29809C26F94a80f63892c1C87b0dF9aD1eeBE4";
export const GROUP_ID = 5n;
export const DECK_TX = (import.meta.env.VITE_DECK_TX ?? "").trim();
export const sepoliaTxUrl = (h: string) => `https://sepolia.etherscan.io/tx/${h}`;

export const submissionAbi = parseAbi(["event Submitted(uint256 groupId, uint8 week, string onedriveUrl, uint256 at, address sender)"]);

const sepoliaClient = createPublicClient({
  chain: sepolia,
  transport: fallback(RPC_URLS.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))),
});

export type Submission = { groupId: string; week: number; value: string; at: number; sender: string; block: string; txHash: string };

export const isTxHash = (v: string) => isHex(v) && v.length === 66;

function decode(logs: Log[], txHash: string, block: bigint): Submission[] {
  return logs
    .filter((l) => l.address.toLowerCase() === INSTRUCTOR_CONTRACT.toLowerCase())
    .flatMap((l) => {
      try {
        const { args } = decodeEventLog({ abi: submissionAbi, data: l.data, topics: l.topics });
        return [{
          groupId: args.groupId.toString(),
          week: Number(args.week),
          value: args.onedriveUrl,
          at: Number(args.at),
          sender: args.sender,
          block: block.toString(),
          txHash,
        }];
      } catch {
        return [];
      }
    });
}

/** Read the Submitted event(s) in one transaction. Falls back to the site's server if the public node pruned it. */
export async function readSubmission(tx: Hex): Promise<{ submissions: Submission[]; via: "browser" | "server" }> {
  try {
    const r = await sepoliaClient.getTransactionReceipt({ hash: tx });
    return { submissions: decode(r.logs, tx, r.blockNumber), via: "browser" };
  } catch {
    const res = await fetch(`/api/deck?tx=${tx}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Couldn't read that transaction from Sepolia.");
    return { submissions: data.submissions as Submission[], via: "server" };
  }
}

export async function sha256File(file: File) {
  const d = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The submitted value may be the hash as PowerShell prints it (upper case), with 0x, quotes or spaces. */
export const normaliseHash = (s: string) => s.trim().replace(/^["']+|["']+$/g, "").replace(/^0x/i, "").replace(/\s+/g, "").toLowerCase();
