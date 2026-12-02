// SoleClaim demo relayer (runs as Vercel Functions, and inside the Vite dev server locally).
// It plays the two lenders, Northgate and Elm Street: it submits the transactions a lender's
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

export type LenderId = "northgate" | "elmstreet";

const env = (k: string) => (process.env[k] ?? "").trim();

function config() {
  const local = env("CHAIN") === "local";
  const chain = local ? hardhat : sepolia;
  const rpc =
    env("RPC_URL") || (local ? "http://127.0.0.1:8545" : env("SEPOLIA_RPC_URL") || "https://ethereum-sepolia-rpc.publicnode.com");
  // Group 5's Sepolia deployment (public); env vars override it.
  const contract = env("CONTRACT_ADDRESS") || env("VITE_CONTRACT_ADDRESS") || (local ? "" : "0x8ae8ed66f79ca5a8668b34760a6b279b82b480cb");
  // MetaMask exports private keys without the 0x prefix; accept both forms.
  const key = (k: string) => (k && !k.startsWith("0x") ? `0x${k}` : k);
  const keys: Record<LenderId, string> = {
    northgate: key(env("NORTHGATE_PRIVATE_KEY")),
    elmstreet: key(env("ELMSTREET_PRIVATE_KEY")),
  };
  const ok = isAddress(contract) && Object.values(keys).every((k) => /^0x[0-9a-fA-F]{64}$/.test(k));
  return { chain, rpc, contract: contract as Address, keys, ok };
}

function clients() {
  const c = config();
  const publicClient = createPublicClient({ chain: c.chain, transport: http(c.rpc, { timeout: 10_000 }) });
  const wallet = (id: LenderId) =>
    createWalletClient({ chain: c.chain, transport: http(c.rpc, { timeout: 10_000 }), account: privateKeyToAccount(c.keys[id] as Hex) });
  return { ...c, publicClient, wallet };
}

// ---------- responses ----------
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
const fail = (status: number, error: string) => json({ error }, status);

// ---------- best-effort rate limit (per server instance) ----------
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
export async function status() {
  const c = config();
  if (!c.ok) return json({ configured: false, chainId: c.chain.id });
  try {
    const { publicClient, wallet } = clients();
    const lenders = await Promise.all(
      (["northgate", "elmstreet"] as LenderId[]).map(async (id) => {
        const address = wallet(id).account.address;
        const [balance, approved] = await Promise.all([
          publicClient.getBalance({ address }),
          publicClient.readContract({ address: c.contract, abi: registryAbi, functionName: "approvedLender", args: [address] }),
        ]);
        return { id, address, approved, balanceEth: formatEther(balance), funded: balance >= MIN_BALANCE_WEI };
      }),
    );
    const ready = lenders.every((l) => l.approved && l.funded);
    return json({ configured: true, ready, chainId: c.chain.id, contract: c.contract, lenders });
  } catch (e) {
    return json({ configured: true, ready: false, error: "Could not reach the chain", detail: String(e).slice(0, 200) }, 503);
  }
}

// ---------- pledge ----------
type PledgeBody = {
  lender: LenderId;
  fingerprint: Hex;
  softFingerprint: Hex;
  borrower: Address;
  deadline: number;
  signature: Hex;
};

const isBytes32 = (v: unknown): v is Hex => typeof v === "string" && isHex(v) && v.length === 66;

function parsePledge(body: any): PledgeBody | string {
  if (!body || typeof body !== "object") return "Send a JSON body.";
  if (body.lender !== "northgate" && body.lender !== "elmstreet") return "Unknown lender.";
  if (!isBytes32(body.fingerprint) || /^0x0+$/.test(body.fingerprint)) return "Fingerprint must be a 32-byte hex value.";
  if (!isBytes32(body.softFingerprint)) return "Soft fingerprint must be a 32-byte hex value.";
  if (typeof body.borrower !== "string" || !isAddress(body.borrower)) return "Borrower must be an address.";
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(body.deadline) || body.deadline < now || body.deadline > now + 3600) return "Consent deadline must be within the next hour.";
  if (typeof body.signature !== "string" || !isHex(body.signature) || body.signature.length !== 132) return "Signature must be 65 bytes.";
  return body as PledgeBody;
}

// Fees: Sepolia's base fee is near zero and blocks have room, so a small tip still gets into the next block.
// Capping the tip makes the lenders' test ETH last hundreds of runs instead of a few dozen
// (a registerPledge uses about 1M gas on Sepolia). maxFee leaves room for the base fee to double.
const MAX_TIP_WEI = 50_000_000n; // 0.05 gwei
const MIN_TIP_WEI = 1_000_000n; // 0.001 gwei
async function feeOverrides(publicClient: ReturnType<typeof clients>["publicClient"]) {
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

async function sendWithRetry(send: () => Promise<Hex>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (e) {
      const msg = String(e);
      // Two visitors at the same moment can race for the same lender nonce: retry with a fresh one.
      if (attempt < 2 && /nonce|replacement transaction underpriced|already known/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 400 + Math.random() * 600));
        continue;
      }
      throw e;
    }
  }
}

function revertReason(e: unknown) {
  const msg = String((e as any)?.shortMessage ?? e);
  const known = ["NotAMember", "NoConsent", "ConsentExpired", "RegistrationsPaused", "EmptyFingerprint", "NotPledged", "NotHoldingLender"];
  return known.find((k) => msg.includes(k)) ?? msg.slice(0, 160);
}

export async function pledge(request: Request) {
  if (request.method !== "POST") return fail(405, "Use POST.");
  const c = config();
  if (!c.ok) return fail(503, "The demo relayer is not configured yet.");
  if (rateLimited(request)) return fail(429, "Too many demo transactions from this connection. Try again in a few minutes.");

  const parsed = parsePledge(await request.json().catch(() => null));
  if (typeof parsed === "string") return fail(400, parsed);
  const { publicClient, wallet, contract, chain } = clients();
  const lender = wallet(parsed.lender);

  // Check the borrower's signature before spending any gas.
  const nonce = await publicClient.readContract({ address: contract, abi: registryAbi, functionName: "nonces", args: [parsed.borrower] });
  const signer = await recoverTypedDataAddress({
    domain: { name: "SoleClaim", version: "1", chainId: chain.id, verifyingContract: contract },
    types: {
      Pledge: [
        { name: "fingerprint", type: "bytes32" },
        { name: "lender", type: "address" },
        { name: "borrower", type: "address" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    },
    primaryType: "Pledge",
    message: {
      fingerprint: parsed.fingerprint,
      lender: lender.account.address,
      borrower: parsed.borrower,
      nonce,
      deadline: BigInt(parsed.deadline),
    },
    signature: parsed.signature,
  });
  if (signer.toLowerCase() !== parsed.borrower.toLowerCase()) return fail(400, "The borrower's signature does not match this pledge.");

  const args = [parsed.fingerprint, parsed.softFingerprint, parsed.borrower, BigInt(parsed.deadline), parsed.signature] as const;
  try {
    const { result } = await publicClient.simulateContract({ address: contract, abi: registryAbi, functionName: "registerPledge", args, account: lender.account });
    const hash = await sendWithRetry(async () =>
      lender.writeContract({ address: contract, abi: registryAbi, functionName: "registerPledge", args, ...(await feeOverrides(publicClient)) }),
    );
    return json({ txHash: hash, lender: lender.account.address, expectSealed: result });
  } catch (e) {
    return fail(400, `The contract refused the pledge: ${revertReason(e)}`);
  }
}

// ---------- release ----------
export async function release(request: Request) {
  if (request.method !== "POST") return fail(405, "Use POST.");
  const c = config();
  if (!c.ok) return fail(503, "The demo relayer is not configured yet.");
  if (rateLimited(request)) return fail(429, "Too many demo transactions from this connection. Try again in a few minutes.");

  const body = await request.json().catch(() => null);
  if (!body || !isBytes32(body.fingerprint)) return fail(400, "Fingerprint must be a 32-byte hex value.");
  const { publicClient, wallet, contract } = clients();
  const [pledged, holder] = await publicClient.readContract({ address: contract, abi: registryAbi, functionName: "checkPledge", args: [body.fingerprint] });
  if (!pledged) return fail(400, "That charge is not pledged.");
  const id = (["northgate", "elmstreet"] as LenderId[]).find((l) => wallet(l).account.address.toLowerCase() === holder.toLowerCase());
  if (!id) return fail(400, "Only the demo lenders' pledges can be released here.");
  const lender = wallet(id);
  try {
    await publicClient.simulateContract({ address: contract, abi: registryAbi, functionName: "release", args: [body.fingerprint], account: lender.account });
    const hash = await sendWithRetry(async () =>
      lender.writeContract({ address: contract, abi: registryAbi, functionName: "release", args: [body.fingerprint], ...(await feeOverrides(publicClient)) }),
    );
    return json({ txHash: hash, lender: lender.account.address });
  } catch (e) {
    return fail(400, `The contract refused the release: ${revertReason(e)}`);
  }
}
