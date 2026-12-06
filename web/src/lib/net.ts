// Network constants and a tiny chain reader with no dependencies, so the home page and the site
// shell can show live chain data without downloading viem. Pages that sign or send use lib/chain.
import { CHAIN_NAME, CONTRACT_ADDRESS, EXPLORER, RPC_URLS } from "../config";

export const isLocal = CHAIN_NAME === "local";
export const networkLabel = isLocal ? "Local test chain" : "Sepolia";
export const contractAddress = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS) ? (CONTRACT_ADDRESS as `0x${string}`) : null;

export const explorer = {
  address: (a: string) => (isLocal ? undefined : `${EXPLORER}/address/${a}`),
  tx: (h: string) => (isLocal ? undefined : `${EXPLORER}/tx/${h}`),
  block: (n: bigint | number) => (isLocal ? undefined : `${EXPLORER}/block/${n.toString()}`),
};

export function shortHex(h: string, head = 6, tail = 4) {
  return h.length <= head + tail + 2 ? h : `${h.slice(0, head + 2)}…${h.slice(-tail)}`;
}

const rpcUrls = () => (isLocal ? [`${window.location.origin}/rpc`] : RPC_URLS);

/** One JSON-RPC batch sent to every public RPC at once: the first good answer wins and the rest
 *  are cancelled, so one slow or broken server never holds the page up. */
async function rpcBatch(calls: { method: string; params: unknown[] }[]): Promise<unknown[]> {
  const body = JSON.stringify(calls.map((c, id) => ({ jsonrpc: "2.0", id, ...c })));
  const ctrls: AbortController[] = [];
  const ask = async (url: string) => {
    const ctrl = new AbortController();
    ctrls.push(ctrl);
    const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body, signal: ctrl.signal });
      const out = (await r.json()) as { id: number; result?: unknown; error?: unknown }[];
      if (!Array.isArray(out) || out.length !== calls.length || out.some((o) => o.error || o.result === undefined)) throw new Error("bad rpc reply");
      return out.sort((a, b) => a.id - b.id).map((o) => o.result);
    } finally {
      clearTimeout(t);
    }
  };
  try {
    return await Promise.any(rpcUrls().map(ask));
  } catch (e) {
    throw e instanceof AggregateError ? e.errors[0] : e;
  } finally {
    ctrls.forEach((c) => c.abort());
  }
}

export type RegisterSnapshot = { block: bigint; blockTime: number; sealed: bigint; attempts: bigint; released: bigint };

// Selectors of the contract's public counters.
const SEL = { sealed: "0x755bfc1a", attempts: "0x1228f910", released: "0xe33b7de3" };

/** The latest block and the register's three counters, in one round trip. */
export async function readSnapshot(): Promise<RegisterSnapshot> {
  const call = (data: string) => ({ method: "eth_call", params: [{ to: contractAddress, data }, "latest"] });
  const res = await rpcBatch([
    { method: "eth_getBlockByNumber", params: ["latest", false] },
    ...(contractAddress ? [call(SEL.sealed), call(SEL.attempts), call(SEL.released)] : []),
  ]);
  const block = res[0] as { number: string; timestamp: string };
  const n = (i: number) => (res[i] ? BigInt(res[i] as string) : 0n);
  return { block: BigInt(block.number), blockTime: Number(BigInt(block.timestamp)), sealed: n(1), attempts: n(2), released: n(3) };
}
