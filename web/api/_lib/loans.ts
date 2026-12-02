// The interactive borrow demo: loan applications from the audience, and the lenders' side of them.
//
// What is on-chain and what isn't:
//   on-chain  - the keyed fingerprint of (title, charge date), the borrower's consent signature,
//               and whether the pledge was sealed or recorded as a double-pledge attempt.
//   off-chain - company, property, values and loan amounts (in the store, never on the chain).
// SoleClaim can't see or check a value. The lenders do that (their own loan-to-value policy below),
// and a lender that wants to share a charge needs the holding lender's signed yes.
import { createHmac, randomBytes } from "node:crypto";
import { isAddress, isHex, parseEventLogs, verifyMessage, type Address, type Hex } from "viem";
import { registryAbi } from "../../src/lib/abi.js";
import { DEMO_FINGERPRINT_KEY, LENDERS, lenderById } from "../../src/content/lenders.js";
import { clients, config, consentMatches, fail, json, revertReason, sendAsLender, type Clients } from "./relayer.js";
import { store, type Store } from "./store.js";

export type LoanStatus = "declined" | "sending" | "pending" | "approved" | "blocked" | "failed" | "released";

export type Loan = {
  id: string;
  createdAt: number;
  updatedAt: number;
  borrower: Address;
  company: string;
  property: string;
  title: string;
  chargeDate: string;
  value: number;
  amount: number;
  ltv: number;
  lender: string;
  fingerprint: Hex;
  softFingerprint: Hex;
  status: LoanStatus;
  reason?: string;
  txHash?: Hex;
  block?: string;
  decidedAt?: number;
  /** Charges already registered on the same title (a second charge, not a duplicate). */
  earlierCharges?: number;
  /** For a blocked application: who already holds the charge. */
  holder?: string;
  holderAddress?: Address;
  claimedAt?: number;
  claimRef?: string;
  verify?: {
    requestedAt: number;
    message: string;
    status: "requested" | "approved" | "declined";
    decidedAt?: number;
    by?: "team" | "auto";
    statement?: string;
    signature?: Hex;
    signer?: Address;
  };
  release?: { requestedAt: number; by: "borrower" | "team"; status: "pending" | "done" | "failed"; txHash?: Hex; at?: number; reason?: string };
  hidden?: boolean;
};

const LOANS = "loans:v1";
const MAX_LOANS = 2000;
const VERIFY_TIMEOUT_MS = 3 * 60 * 1000; // no answer from the holding lender means no
const PENDING_TIMEOUT_MS = 10 * 60 * 1000;

const now = () => Date.now();
const fmtGbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");

// ---------- text checks ----------
// A short screen for words that shouldn't appear on the big screen. The team can also hide any card.
const BLOCKED_WORDS = [
  "fuck", "shit", "cunt", "bitch", "bastard", "dick", "cock", "pussy", "wank", "twat", "slut", "whore",
  "nigger", "nigga", "faggot", "fag", "retard", "spastic", "paki", "chink", "kike", "tranny", "rape", "nazi", "hitler",
];
function unsafeText(s: string) {
  const flat = s
    .toLowerCase()
    .replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/[5$]/g, "s").replace(/7/g, "t")
    .replace(/[^a-z]/g, "");
  return BLOCKED_WORDS.some((w) => flat.includes(w));
}
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// ---------- fingerprints (same as the browser's, recomputed here so the two always agree) ----------
const normaliseTitle = (t: string) => t.toUpperCase().replace(/\s+/g, "");
const hmac = (msg: string) => ("0x" + createHmac("sha256", DEMO_FINGERPRINT_KEY).update(msg).digest("hex")) as Hex;
export const fingerprintsFor = (title: string, chargeDate: string) => ({
  fingerprint: hmac(`UKCHARGE|${normaliseTitle(title)}|${chargeDate}`),
  softFingerprint: hmac(`UKTITLE|${normaliseTitle(title)}`),
});

// ---------- storage helpers ----------
function needStore(): Store | Response {
  const s = store();
  return s ?? fail(503, "The demo's storage isn't connected yet (Upstash Redis in Vercel → Storage).");
}
async function save(s: Store, loan: Loan) {
  loan.updatedAt = now();
  await s.hset(LOANS, loan.id, loan);
}
export async function allLoans(s: Store) {
  const map = await s.hgetall<Loan>(LOANS);
  return Object.values(map).sort((a, b) => b.createdAt - a.createdAt);
}

/** What a borrower's browser may see about its own application. */
export function publicLoan(l: Loan) {
  const { hidden, ...rest } = l;
  void hidden;
  return rest;
}

// ---------- settling transactions ----------
/** Check a pending transaction and record the outcome. Safe to run twice: the result is the same. */
async function settle(s: Store, cl: Clients, loan: Loan): Promise<boolean> {
  let changed = false;

  if (loan.status === "pending" && loan.txHash) {
    const receipt = await cl.publicClient.getTransactionReceipt({ hash: loan.txHash }).catch(() => null);
    if (receipt) {
      loan.block = receipt.blockNumber.toString();
      loan.decidedAt = now();
      if (receipt.status !== "success") {
        loan.status = "failed";
        loan.reason = "The transaction was reverted.";
      } else {
        const events = parseEventLogs({ abi: registryAbi, logs: receipt.logs });
        const sealed = events.find((e) => e.eventName === "Pledged");
        const dup = events.find((e) => e.eventName === "DoublePledgeAttempt");
        if (sealed && sealed.eventName === "Pledged") {
          loan.status = "approved";
          loan.earlierCharges = Number(sealed.args.earlierChargesOnTitle);
        } else if (dup && dup.eventName === "DoublePledgeAttempt") {
          loan.status = "blocked";
          loan.holderAddress = dup.args.holdingLender;
          loan.holder = cl.lenderByAddress(dup.args.holdingLender)?.id ?? "other";
        } else {
          loan.status = "failed";
          loan.reason = "No SoleClaim event in the transaction.";
        }
      }
      changed = true;
    } else if (now() - loan.createdAt > PENDING_TIMEOUT_MS) {
      loan.status = "failed";
      loan.reason = "The transaction wasn't mined in time.";
      changed = true;
    }
  }

  if (loan.release?.status === "pending" && loan.release.txHash) {
    const receipt = await cl.publicClient.getTransactionReceipt({ hash: loan.release.txHash }).catch(() => null);
    if (receipt) {
      if (receipt.status === "success") {
        loan.release.status = "done";
        loan.release.at = now();
        loan.status = "released";
      } else {
        loan.release.status = "failed";
        loan.release.reason = "The release was reverted.";
      }
      changed = true;
    }
  }

  // The holding lender didn't answer in time: without its signature, the answer is no.
  if (loan.verify?.status === "requested" && now() - loan.verify.requestedAt > VERIFY_TIMEOUT_MS) {
    loan.verify.status = "declined";
    loan.verify.by = "auto";
    loan.verify.decidedAt = now();
    changed = true;
  }

  if (changed) await save(s, loan);
  return changed;
}

/** Settle the open items in a list (a few at a time, so one slow RPC doesn't hold up the page). */
export async function settleMany(s: Store, loans: Loan[], limit = 12) {
  const c = config();
  if (!c.ok) return;
  const cl = clients();
  const open = loans
    .filter((l) => l.status === "pending" || l.release?.status === "pending" || l.verify?.status === "requested")
    .slice(0, limit);
  await Promise.all(open.map((l) => settle(s, cl, l).catch(() => false)));
}

// ---------- borrower API ----------
async function borrowerSigned(loan: Loan, action: string, signature: unknown) {
  if (typeof signature !== "string" || !isHex(signature)) return false;
  return verifyMessage({ address: loan.borrower, message: `SoleClaim demo: ${action} ${loan.id}`, signature }).catch(() => false);
}

async function apply(s: Store, body: any, request: Request) {
  const c = config();
  if (!c.ok) return fail(503, "The demo lenders aren't connected yet.");
  const lender = c.active.find((l) => l.id === body?.lender);
  if (!lender) return fail(400, "Choose one of the verified lenders.");

  const company = clean(body.company, 60);
  const property = clean(body.property, 90);
  const title = clean(body.title, 20);
  const chargeDate = clean(body.chargeDate, 10);
  const value = Number(body.value);
  const amount = Number(body.amount);
  if (company.length < 2) return fail(400, "Add a (fictional) company name.");
  if (property.length < 3) return fail(400, "Add a (fictional) property address.");
  if (!/^[A-Za-z]{1,3}\s?\d{1,7}$/.test(title)) return fail(400, "Title numbers look like TGL 482193: up to 3 letters, then digits.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(chargeDate) || Number.isNaN(Date.parse(chargeDate))) return fail(400, "Give the charge date as a date.");
  if (!Number.isFinite(value) || value < 10_000 || value > 500_000_000) return fail(400, "Property value must be between £10,000 and £500m.");
  if (!Number.isFinite(amount) || amount < 1_000 || amount > value) return fail(400, "The loan must be at least £1,000 and no more than the property value.");
  if (unsafeText(`${company} ${property}`)) return fail(400, "Please keep names clean: this goes on the big screen.");

  const borrower = body.borrower;
  if (typeof borrower !== "string" || !isAddress(borrower)) return fail(400, "Borrower must be an address.");
  const deadline = Number(body.deadline);
  const nowSec = Math.floor(now() / 1000);
  if (!Number.isInteger(deadline) || deadline < nowSec || deadline > nowSec + 3600) return fail(400, "Consent deadline must be within the next hour.");
  if (typeof body.signature !== "string" || !isHex(body.signature) || body.signature.length !== 132) return fail(400, "Signature must be 65 bytes.");

  const fps = fingerprintsFor(title, chargeDate);
  if (body.fingerprint !== fps.fingerprint || body.softFingerprint !== fps.softFingerprint)
    return fail(400, "The fingerprint doesn't match the title and date.");

  // Fair use: per borrower key, and a cap for the whole room (everyone may share one Wi-Fi address).
  if ((await s.hit(`rl:b:${borrower.toLowerCase()}`, 600)) > 8) return fail(429, "That's a lot of loans! Wait a few minutes before the next one.");
  if ((await s.hit(`rl:all:${Math.floor(now() / 3_600_000)}`, 3600)) > 600) return fail(429, "The demo is at its hourly limit. Try again soon.");
  if ((await s.hlen(LOANS)) >= MAX_LOANS) return fail(503, "The demo is full. Ask the team to reset it.");

  const busy = (await allLoans(s)).find(
    (l) => l.borrower.toLowerCase() === borrower.toLowerCase() && (l.status === "pending" || l.status === "sending"),
  );
  if (busy) return fail(409, "Your last application is still being checked. Wait for its answer first.");

  const ltv = amount / value;
  const loan: Loan = {
    id: randomBytes(9).toString("base64url"),
    createdAt: now(),
    updatedAt: now(),
    borrower: borrower as Address,
    company,
    property,
    title: title.toUpperCase(),
    chargeDate,
    value: Math.round(value),
    amount: Math.round(amount),
    ltv,
    lender: lender.id,
    ...fps,
    status: "sending",
  };

  // 1. The lender's own credit check, off-chain. SoleClaim never sees or checks the value.
  if (ltv > lender.maxLtv + 1e-9) {
    loan.status = "declined";
    loan.decidedAt = now();
    loan.reason = `${lender.short} lends up to ${Math.round(lender.maxLtv * 100)}% of the property value. You asked for ${Math.round(ltv * 100)}% (${fmtGbp(amount)} of ${fmtGbp(value)}).`;
    await save(s, loan);
    return json({ loan: publicLoan(loan) });
  }

  // 2. SoleClaim: is this exact charge already pledged? The lender registers the pledge on-chain.
  const cl = clients();
  const lenderAddress = cl.wallet(lender.id).account.address;
  const consent = { fingerprint: fps.fingerprint, lender: lenderAddress, borrower: borrower as Address, deadline, signature: body.signature as Hex };
  if (!(await consentMatches(cl, consent))) return fail(400, "Your consent signature doesn't match this application.");

  await save(s, loan);
  try {
    const args = [fps.fingerprint, fps.softFingerprint, borrower as Address, BigInt(deadline), body.signature as Hex] as const;
    loan.txHash = await sendAsLender(cl, lender.id, { functionName: "registerPledge", args });
    loan.status = "pending";
  } catch (e) {
    loan.status = "failed";
    loan.reason = `The lender couldn't register it: ${revertReason(e)}`;
  }
  await save(s, loan);
  void request;
  return json({ loan: publicLoan(loan) });
}

async function borrowerAction(s: Store, body: any) {
  const loan = typeof body?.id === "string" ? await s.hget<Loan>(LOANS, body.id) : null;
  if (!loan) return fail(404, "Application not found (the demo may have been reset).");
  const action = body.action as string;
  if (!(await borrowerSigned(loan, action, body.signature))) return fail(403, "Only the borrower who applied can do that.");
  const lender = lenderById(loan.lender);

  if (action === "claim") {
    const ok = loan.status === "approved" || (loan.status === "blocked" && loan.verify?.status === "approved");
    if (!ok) return fail(400, "This loan isn't approved.");
    if (!loan.claimedAt) {
      loan.claimedAt = now();
      loan.claimRef = `DEMO-${randomBytes(3).toString("hex").toUpperCase()}`;
      await save(s, loan);
    }
    return json({ loan: publicLoan(loan) });
  }

  if (action === "verify") {
    if (loan.status !== "blocked") return fail(400, "Only a blocked application needs the holding lender's answer.");
    if (loan.holder === "other" || !lenderById(loan.holder)) return fail(400, "The holding lender isn't one of the demo lenders.");
    if (loan.verify) return json({ loan: publicLoan(loan) });
    const message = clean(body.message, 280);
    if (unsafeText(message)) return fail(400, "Please keep the message clean: this goes on the big screen.");
    loan.verify = { requestedAt: now(), message, status: "requested" };
    await save(s, loan);
    return json({ loan: publicLoan(loan) });
  }

  if (action === "repay") {
    if (loan.status !== "approved") return fail(400, `Only a loan sealed to ${lender?.short ?? "a lender"} can be repaid here.`);
    return startRelease(s, loan, "borrower");
  }

  return fail(400, "Unknown action.");
}

async function startRelease(s: Store, loan: Loan, by: "borrower" | "team") {
  if (loan.release?.status === "pending" || loan.release?.status === "done") return json({ loan: publicLoan(loan) });
  const c = config();
  if (!c.ok) return fail(503, "The demo lenders aren't connected yet.");
  const cl = clients();
  try {
    const txHash = await sendAsLender(cl, loan.lender, { functionName: "release", args: [loan.fingerprint] });
    loan.release = { requestedAt: now(), by, status: "pending", txHash };
  } catch (e) {
    loan.release = { requestedAt: now(), by, status: "failed", reason: revertReason(e) };
  }
  await save(s, loan);
  return json({ loan: publicLoan(loan) });
}

/** /api/loan: GET ?ids=a,b,c (your own applications), POST apply / claim / verify / repay. */
export async function loanEndpoint(request: Request) {
  const s = needStore();
  if (s instanceof Response) return s;

  if (request.method === "GET") {
    const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").filter((x) => /^[\w-]{6,20}$/.test(x)).slice(0, 30);
    const loans = (await Promise.all(ids.map((id) => s.hget<Loan>(LOANS, id)))).filter((l): l is Loan => Boolean(l));
    await settleMany(s, loans);
    return json({ loans: loans.map(publicLoan) });
  }
  if (request.method !== "POST") return fail(405, "Use GET or POST.");
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail(400, "Send a JSON body.");
  try {
    if (body.action === "apply") return await apply(s, body, request);
    return await borrowerAction(s, body);
  } catch (e) {
    return fail(500, `Something went wrong: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
  }
}

// ---------- team API (the lenders' dashboard) ----------
function teamAllowed(request: Request) {
  const expected = (process.env.DASHBOARD_PASSWORD ?? "").trim();
  if (!expected) return "unset" as const;
  const given = (request.headers.get("x-team-key") ?? "").trim();
  if (!given) return false;
  // Compare HMACs so the comparison takes the same time whatever the input.
  const a = createHmac("sha256", "soleclaim-team").update(given).digest("hex");
  const b = createHmac("sha256", "soleclaim-team").update(expected).digest("hex");
  return a === b;
}

async function holderStatement(cl: Clients, loan: Loan) {
  const holder = lenderById(loan.holder);
  const asking = lenderById(loan.lender);
  const statement =
    `SoleClaim demo · ${holder?.name} confirms it agrees to ${asking?.name} lending against the charge ` +
    `${loan.fingerprint} (borrower ${loan.borrower}). Ranking and priority are agreed between the lenders.`;
  const account = cl.wallet(loan.holder!).account;
  const signature = await account.signMessage!({ message: statement });
  return { statement, signature, signer: account.address };
}

/** /api/team: GET the dashboard feed, POST team actions. Needs the team password. */
export async function teamEndpoint(request: Request) {
  const allowed = teamAllowed(request);
  if (allowed === "unset") return fail(503, "Set DASHBOARD_PASSWORD in Vercel to open the dashboard.");
  // Slow down guessing: a short pause on every wrong password.
  if (!allowed) {
    await new Promise((r) => setTimeout(r, 800));
    return fail(401, "Wrong team password.");
  }
  const s = needStore();
  if (s instanceof Response) return s;

  if (request.method === "GET") {
    const loans = await allLoans(s);
    await settleMany(s, loans, 16);
    const fresh = await allLoans(s);
    return json({ loans: fresh.slice(0, 400), total: fresh.length, storage: s.kind, lenders: LENDERS, at: now() });
  }
  if (request.method !== "POST") return fail(405, "Use GET or POST.");
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail(400, "Send a JSON body.");

  if (body.action === "login") return json({ ok: true });
  if (body.action === "reset") {
    if (body.confirm !== "RESET") return fail(400, "Confirm the reset.");
    await s.del(LOANS);
    return json({ ok: true });
  }

  const loan = typeof body.id === "string" ? await s.hget<Loan>(LOANS, body.id) : null;
  if (!loan) return fail(404, "Application not found.");

  if (body.action === "hide") {
    loan.hidden = Boolean(body.hidden);
    await save(s, loan);
    return json({ loan });
  }
  if (body.action === "release") {
    if (loan.status !== "approved") return fail(400, "Only a sealed loan can be marked repaid.");
    return startRelease(s, loan, "team");
  }
  if (body.action === "verify") {
    if (loan.verify?.status !== "requested") return fail(400, "There's no open request on this application.");
    const c = config();
    if (!c.ok) return fail(503, "The demo lenders aren't connected yet.");
    if (body.decision === "approve") {
      const signed = await holderStatement(clients(), loan);
      loan.verify = { ...loan.verify, status: "approved", by: "team", decidedAt: now(), ...signed };
    } else {
      loan.verify = { ...loan.verify, status: "declined", by: "team", decidedAt: now() };
    }
    await save(s, loan);
    return json({ loan });
  }
  return fail(400, "Unknown action.");
}
