// SoleClaim demo relayer (runs as Vercel Functions, and inside the Vite dev server locally).
// It plays the verified lenders (see src/content/lenders.ts): it submits the transactions a lender's
// loan system would send. The borrower signs consent in the visitor's own browser; the relayer
// never holds a borrower key. The lender keys are Sepolia test keys set as server secrets.
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  http,
  isAddress,
  isHex,
  recoverTypedDataAddress,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hardhat, sepolia } from "viem/chains";
import { registryAbi } from "../../src/lib/abi.js";
import { LENDERS, type LenderInfo } from "../../src/content/lenders.js";
import { store } from "./store.js";

export type LenderId = string;

const env = (k: string) => (process.env[k] ?? "").trim();
// MetaMask exports private keys without the 0x prefix; accept both forms.
const normKey = (k: string) => (k && !k.startsWith("0x") ? `0x${k}` : k);
const isKey = (k: string) => /^0x[0-9a-fA-F]{64}$/.test(k);

/** The two lenders the scripted /demo page uses. */
const CAST = ["northgate", "elmstreet"];

export function config() {
  const local = env("CHAIN") === "local";
  const chain = local ? hardhat : sepolia;
  const rpc =
    env("RPC_URL") || (local ? "http://127.0.0.1:8545" : env("SEPOLIA_RPC_URL") || "https://ethereum-sepolia-rpc.publicnode.com");
  // Group 5's Sepolia deployment (public); env vars override it.
  const contract = env("CONTRACT_ADDRESS") || env("VITE_CONTRACT_ADDRESS") || (local ? "" : "0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb");
  const keys: Record<string, Hex> = {};
  for (const l of LENDERS) {
    const k = normKey(env(l.envKey));
    if (isKey(k)) keys[l.id] = k as Hex;
  }
  const active = LENDERS.filter((l) => keys[l.id]);
  const ok = isAddress(contract) && active.length > 0;
  return { chain, rpc, local, contract: contract as Address, keys, active, ok };
}

export function clients() {
  const c = config();
  const publicClient = createPublicClient({ chain: c.chain, transport: http(c.rpc, { timeout: 10_000 }) });
  const wallet = (id: LenderId) => {
    if (!c.keys[id]) throw new Error(`Lender ${id} is not connected.`);
    return createWalletClient({ chain: c.chain, transport: http(c.rpc, { timeout: 10_000 }), account: privateKeyToAccount(c.keys[id]) });
  };
  const lenderByAddress = (a: string): LenderInfo | undefined =>
    c.active.find((l) => privateKeyToAccount(c.keys[l.id]).address.toLowerCase() === a.toLowerCase());
  return { ...c, publicClient, wallet, lenderByAddress };
}
export type Clients = ReturnType<typeof clients>;

// ---------- responses ----------
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
export const fail = (status: number, error: string) => json({ error }, status);

// ---------- best-effort rate limit for the scripted demo (per server instance) ----------
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_TX_PER_WINDOW = 12; // about four full demo runs
function rateLimited(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_TX_PER_WINDOW) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

const MIN_BALANCE_WEI = 2_000_000_000_000_000n; // 0.002 test ETH: below this, the site switches to replay

// ---------- status ----------
export async function lenderStatus() {
  const { publicClient, wallet, contract, active } = clients();
  return Promise.all(
    active.map(async (l) => {
      const address = wallet(l.id).account.address;
      const [balance, approved] = await Promise.all([
        publicClient.getBalance({ address }),
        publicClient.readContract({ address: contract, abi: registryAbi, functionName: "approvedLender", args: [address] }),
      ]);
      return { id: l.id, name: l.name, address, approved, balanceEth: formatEther(balance), funded: balance >= MIN_BALANCE_WEI };
    }),
  );
}

/** Error text with every URL removed: a private RPC URL (e.g. Alchemy) carries its API key, and
 *  library errors quote the URL they failed on. Anything sent back to a browser goes through this. */
export const scrub = (s: string) => s.replace(/https?:\/\/[^\s"'<>]+/g, "[rpc]");

/** Which RPC the server uses, by provider name only (never the URL, which may hold a key). */
function rpcProvider(url: string) {
  try {
    const h = new URL(url).hostname;
    return h.includes("alchemy") ? "alchemy" : h.includes("infura") ? "infura" : h.includes("publicnode") ? "publicnode" : h === "127.0.0.1" ? "local" : "custom";
  } catch {
    return "custom";
  }
}

export async function status() {
  const c = config();
  if (!c.ok) return json({ configured: false, chainId: c.chain.id });
  try {
    const lenders = await lenderStatus();
    const cast = lenders.filter((l) => CAST.includes(l.id));
    const ready = cast.length === CAST.length && cast.every((l) => l.approved && l.funded);
    return json({ configured: true, ready, chainId: c.chain.id, contract: c.contract, rpc: rpcProvider(c.rpc), lenders, storage: store()?.kind ?? "none" });
  } catch (e) {
    return json({ configured: true, ready: false, error: "Could not reach the chain", detail: scrub(String(e)).slice(0, 200) }, 503);
  }
}

// ---------- shared checks ----------
export const isBytes32 = (v: unknown): v is Hex => typeof v === "string" && isHex(v) && v.length === 66;

export const PLEDGE_TYPES = {
  Pledge: [
    { name: "fingerprint", type: "bytes32" },
    { name: "lender", type: "address" },
    { name: "borrower", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

/** True if the borrower signed consent to pledge this fingerprint to this lender (checked before spending gas). */
export async function consentMatches(
  cl: Clients,
  p: { fingerprint: Hex; lender: Address; borrower: Address; deadline: number; signature: Hex },
) {
  const nonce = await cl.publicClient.readContract({ address: cl.contract, abi: registryAbi, functionName: "nonces", args: [p.borrower] });
  const signer = await recoverTypedDataAddress({
    domain: { name: "SoleClaim", version: "1", chainId: cl.chain.id, verifyingContract: cl.contract },
    types: PLEDGE_TYPES,
    primaryType: "Pledge",
    message: { fingerprint: p.fingerprint, lender: p.lender, borrower: p.borrower, nonce, deadline: BigInt(p.deadline) },
    signature: p.signature,
  });
  return signer.toLowerCase() === p.borrower.toLowerCase();
}

// Fees: Sepolia's base fee is near zero and blocks have room, so a small tip still gets into the next block.
// Capping the tip makes the lenders' test ETH last hundreds of runs instead of a few dozen
// (a registerPledge uses about 1M gas on Sepolia). maxFee leaves room for the base fee to double.
const MAX_TIP_WEI = 50_000_000n; // 0.05 gwei
const MIN_TIP_WEI = 1_000_000n; // 0.001 gwei
async function feeOverrides(publicClient: Clients["publicClient"]) {
  try {
    const [block, suggested] = await Promise.all([
      publicClient.getBlock(),
      publicClient.estimateMaxPriorityFeePerGas().catch(() => MAX_TIP_WEI),
    ]);
    const tip = suggested > MAX_TIP_WEI ? MAX_TIP_WEI : suggested < MIN_TIP_WEI ? MIN_TIP_WEI : suggested;
    return { maxPriorityFeePerGas: tip, maxFeePerGas: (block.baseFeePerGas ?? 0n) * 2n + tip };
  } catch {
    return {}; // fall back to the library's own estimate
  }
}

export function revertReason(e: unknown) {
  const msg = scrub(String((e as any)?.shortMessage ?? e));
  const known = ["NotAMember", "NoConsent", "ConsentExpired", "RegistrationsPaused", "EmptyFingerprint", "NotPledged", "NotHoldingLender"];
  return known.find((k) => msg.includes(k)) ?? msg.slice(0, 160);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const NONCE_CLASH = /nonce too low|nonce has already been used|replacement transaction underpriced|already known|nonce.*(lower|expired)/i;

/**
 * Send one contract call as a lender, one at a time per lender.
 *
 * A room full of people borrowing at once means many transactions from the same lender wallet within
 * seconds. Each needs the next nonce, and load-balanced public RPCs don't always see each other's
 * pending transactions yet. So each lender has a short lock in the store, and the store remembers the
 * last nonce used: the next one is max(chain's pending count, last used + 1).
 */
export async function sendAsLender(
  cl: Clients,
  id: LenderId,
  call: { functionName: "registerPledge" | "release"; args: readonly unknown[] },
): Promise<Hex> {
  const lender = cl.wallet(id);
  const address = lender.account.address;
  // Estimate outside the lock (it also catches a revert before anything is sent).
  const gas = await cl.publicClient.estimateContractGas({
    address: cl.contract,
    abi: registryAbi,
    functionName: call.functionName,
    args: call.args as any,
    account: lender.account,
  });
  const fees = await feeOverrides(cl.publicClient);
  const s = store();
  const lockKey = `lock:${cl.chain.id}:${id}`;
  const nonceKey = `nonce:${cl.chain.id}:${id}`;
  const token = Math.random().toString(36).slice(2);

  if (s) {
    const until = Date.now() + 25_000;
    while (!(await s.setnx(lockKey, token, 20_000))) {
      if (Date.now() > until) throw new Error("The lender is busy with other applications. Try again in a moment.");
      await sleep(150 + Math.random() * 200);
    }
  }
  try {
    const pending = await cl.publicClient.getTransactionCount({ address, blockTag: "pending" });
    const last = s ? await s.get<number>(nonceKey) : null;
    // Trust the remembered nonce only if it is close to the chain's view (a stale value would leave a gap).
    let nonce = last !== null && last + 1 > pending && last + 1 - pending < 12 ? last + 1 : pending;
    for (let attempt = 0; ; attempt++) {
      try {
        const hash = await lender.writeContract({
          address: cl.contract,
          abi: registryAbi,
          functionName: call.functionName,
          args: call.args as any,
          gas: (gas * 12n) / 10n,
          nonce,
          ...fees,
        });
        if (s) await s.set(nonceKey, nonce, 3600);
        return hash;
      } catch (e) {
        if (attempt < 4 && NONCE_CLASH.test(String(e))) {
          nonce += 1;
          continue;
        }
        throw e;
      }
    }
  } finally {
    if (s && (await s.get<string>(lockKey)) === token) await s.del(lockKey);
  }
}

// ---------- pledge (scripted /demo page) ----------
type PledgeBody = {
  lender: LenderId;
  fingerprint: Hex;
  softFingerprint: Hex;
  borrower: Address;
  deadline: number;
  signature: Hex;
};

function parsePledge(body: any, active: LenderInfo[]): PledgeBody | string {
  if (!body || typeof body !== "object") return "Send a JSON body.";
  if (!active.some((l) => l.id === body.lender)) return "Unknown lender.";
  if (!isBytes32(body.fingerprint) || /^0x0+$/.test(body.fingerprint)) return "Fingerprint must be a 32-byte hex value.";
  if (!isBytes32(body.softFingerprint)) return "Soft fingerprint must be a 32-byte hex value.";
  if (typeof body.borrower !== "string" || !isAddress(body.borrower)) return "Borrower must be an address.";
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(body.deadline) || body.deadline < now || body.deadline > now + 3600) return "Consent deadline must be within the next hour.";
  if (typeof body.signature !== "string" || !isHex(body.signature) || body.signature.length !== 132) return "Signature must be 65 bytes.";
  return body as PledgeBody;
}

export async function pledge(request: Request) {
  if (request.method !== "POST") return fail(405, "Use POST.");
  const c = config();
  if (!c.ok) return fail(503, "The demo relayer is not configured yet.");
  if (rateLimited(request)) return fail(429, "Too many demo transactions from this connection. Try again in a few minutes.");

  const parsed = parsePledge(await request.json().catch(() => null), c.active);
  if (typeof parsed === "string") return fail(400, parsed);
  const cl = clients();
  const lender = cl.wallet(parsed.lender);

  if (!(await consentMatches(cl, { ...parsed, lender: lender.account.address })))
    return fail(400, "The borrower's signature does not match this pledge.");

  const args = [parsed.fingerprint, parsed.softFingerprint, parsed.borrower, BigInt(parsed.deadline), parsed.signature] as const;
  try {
    const { result } = await cl.publicClient.simulateContract({ address: cl.contract, abi: registryAbi, functionName: "registerPledge", args, account: lender.account });
    const hash = await sendAsLender(cl, parsed.lender, { functionName: "registerPledge", args });
    return json({ txHash: hash, lender: lender.account.address, expectSealed: result });
  } catch (e) {
    return fail(400, `The contract refused the pledge: ${revertReason(e)}`);
  }
}

// ---------- release (scripted /demo page) ----------
export async function release(request: Request) {
  if (request.method !== "POST") return fail(405, "Use POST.");
  const c = config();
  if (!c.ok) return fail(503, "The demo relayer is not configured yet.");
  if (rateLimited(request)) return fail(429, "Too many demo transactions from this connection. Try again in a few minutes.");

  const body = await request.json().catch(() => null);
  if (!body || !isBytes32(body.fingerprint)) return fail(400, "Fingerprint must be a 32-byte hex value.");
  const cl = clients();
  const [pledged, holder] = await cl.publicClient.readContract({ address: cl.contract, abi: registryAbi, functionName: "checkPledge", args: [body.fingerprint] });
  if (!pledged) return fail(400, "That charge is not pledged.");
  const l = cl.lenderByAddress(holder);
  if (!l) return fail(400, "Only the demo lenders' pledges can be released here.");
  try {
    const hash = await sendAsLender(cl, l.id, { functionName: "release", args: [body.fingerprint] });
    return json({ txHash: hash, lender: cl.wallet(l.id).account.address });
  } catch (e) {
    return fail(400, `The contract refused the release: ${revertReason(e)}`);
  }
}
