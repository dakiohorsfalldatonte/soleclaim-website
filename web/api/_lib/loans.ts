// The interactive borrow demo: loan applications from the audience, and the lenders' side of them.
//
// What is on-chain and what isn't:
//   on-chain  - the keyed fingerprint of (title, charge date, rank), the borrower's consent signature,
//               and whether the pledge was sealed or recorded as a double-pledge attempt.
//   off-chain - company, property, values and loan amounts (in the store, never on the chain).
//
// Who does what:
//   borrower  - applies, and signs consent with a key that only their phone holds. Every pledge needs that
//               signature, and a property (title number) belongs to the first borrower key that uses it,
//               so nobody can pledge someone else's property.
//   lender    - checks the value (its own loan-to-value limit) and registers ("uploads") pledges on-chain.
//   automatic - when a charge is already pledged, the holding lender's system answers with its own figures
//               (signed), and the new loan is accepted as a second charge only if it fits in the equity left:
//                 available = min(this lender's valuation, the first lender's valuation) - every loan still
//                             sealed on the title
//               A first loan that has been repaid and released no longer blocks anything on-chain.
// SoleClaim itself never sees a value: the lenders' systems compare figures with each other.
import { createHmac, randomBytes } from "node:crypto";
import { isAddress, isHex, parseEventLogs, verifyMessage, type Address, type Hex } from "viem";
import { registryAbi } from "../../src/lib/abi.js";
import { DEMO_FINGERPRINT_KEY, LENDERS, lenderById, type LenderInfo } from "../../src/content/lenders.js";
import { borrowerId, type Loan } from "../../src/content/loan-types.js";
import { clients, config, consentMatches, fail, json, revertReason, scrub, sendAsLender, type Clients } from "./relayer.js";
import { store, type Store } from "./store.js";

export type { Loan };

const LOANS = "loans:v1";
const TITLES = "titles:v1"; // the demo "Land Registry": title number -> owning borrower key
const MAX_LOANS = 2000;
const PENDING_TIMEOUT_MS = 10 * 60 * 1000;

const now = () => Date.now();
const today = () => new Date().toISOString().slice(0, 10);
const fmtGbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};

// ---------- fingerprints (same as the browser's, recomputed here so the two always agree) ----------
const normaliseTitle = (t: string) => t.toUpperCase().replace(/\s+/g, "");
const hmac = (msg: string) => ("0x" + createHmac("sha256", DEMO_FINGERPRINT_KEY).update(msg).digest("hex")) as Hex;
/** A first charge is title + date. A later charge on the same day also carries its rank (its entry on the register). */
export const fingerprintsFor = (title: string, chargeDate: string, rank = 1) => ({
  fingerprint: hmac(`UKCHARGE|${normaliseTitle(title)}|${chargeDate}${rank > 1 ? `|${rank}` : ""}`),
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
const getLoan = (s: Store, id: unknown) => (typeof id === "string" && /^[\w-]{6,20}$/.test(id) ? s.hget<Loan>(LOANS, id) : Promise.resolve(null));
const newId = () => randomBytes(9).toString("base64url");

/** Run fn while holding a short lock on one application, so two pages polling at once can't both act on it. */
async function withLock<T>(s: Store, id: string, fn: () => Promise<T>, waitMs = 0): Promise<T | null> {
  const key = `lock:loan:${id}`;
  const token = randomBytes(6).toString("hex");
  const until = now() + waitMs;
  while (!(await s.setnx(key, token, 30_000))) {
    if (now() >= until) return null;
    await sleep(150);
  }
  try {
    return await fn();
  } finally {
    if ((await s.get<string>(key)) === token) await s.del(key);
  }
}

/** What a borrower's browser may see about its own application. */
export function publicLoan(l: Loan) {
  const { hidden, ...rest } = l;
  void hidden;
  return rest;
}

// ---------- the automatic decision on a blocked application ----------
async function answerStatement(cl: Clients, loan: Loan, holder: LenderInfo, asking: LenderInfo, a: { loanAmount: number; valuation: number; share: number }) {
  const statement =
    `SoleClaim demo · ${holder.name}'s loan system answers ${asking.name}: we hold a loan of ${fmtGbp(a.loanAmount)} against charge ` +
    `${loan.fingerprint} (borrower ${loan.borrower}), ${a.share >= 1 ? "equal to" : `${pct(a.share)} of`} our valuation of ` +
    `${fmtGbp(a.valuation)}. Any further charge ranks behind ours.`;
  const account = cl.wallet(holder.id).account;
  const signature = await account.signMessage!({ message: statement });
  return { statement, signature, signer: account.address };
}

/**
 * The charge is already pledged. The holding lender's system confirms its loan (signed), and the new loan is
 * accepted as a second charge if it fits in the equity left, or declined if it doesn't.
 */
async function autoDecide(s: Store, cl: Clients, loan: Loan) {
  const holder = lenderById(loan.holder);
  const asking = lenderById(loan.lender);
  if (!holder || !asking) {
    loan.decision = { at: now(), outcome: "declined", reason: "The charge is held by a lender outside this demo, so it can't confirm its loan here. Without that, the answer is no." };
    return;
  }
  const all = await allLoans(s);
  // Every loan still sealed on this property, at any rank and with any lender.
  const onTitle = all.filter((l) => l.id !== loan.id && normaliseTitle(l.title) === normaliseTitle(loan.title) && l.status === "approved");
  const first = onTitle.find((l) => l.lender === holder.id && l.fingerprint === loan.fingerprint);
  if (!first) {
    loan.verify = { requestedAt: now(), askedBy: asking.id, status: "declined", by: "auto", decidedAt: now() };
    loan.decision = { at: now(), outcome: "declined", reason: `${holder.short} has no loan record it can confirm for this charge. Without its signed answer, the answer is no.` };
    return;
  }
  const answer = { hasLoan: true, loanAmount: first.amount, valuation: first.value, share: first.amount / first.value };
  loan.verify = { requestedAt: now(), askedBy: asking.id, status: "approved", by: "auto", decidedAt: now(), answer, ...(await answerStatement(cl, loan, holder, asking, answer)) };

  const outstanding = onTitle.reduce((sum, l) => sum + l.amount, 0);
  // The lower valuation: a borrower can't make room by telling the second lender a higher value.
  const basis = Math.min(loan.value, first.value);
  const available = Math.max(0, basis - outstanding);
  const figures = { basis, outstanding, available };

  if (loan.amount > available) {
    loan.decision = {
      at: now(),
      outcome: "declined",
      reason: `You asked for ${fmtGbp(loan.amount)}, but only ${fmtGbp(available)} is free: ${fmtGbp(basis)} value minus ${fmtGbp(outstanding)} already lent against it.`,
      ...figures,
    };
    return;
  }

  const rank = Math.max(2, onTitle.length + 1);
  const chargeDate = today();
  const child: Loan = {
    id: newId(),
    createdAt: now(),
    updatedAt: now(),
    borrower: loan.borrower,
    company: loan.company,
    property: loan.property,
    title: loan.title,
    chargeDate,
    rank,
    value: loan.value,
    amount: loan.amount,
    ltv: loan.amount / loan.value,
    lender: asking.id,
    ...fingerprintsFor(loan.title, chargeDate, rank),
    status: "offer",
    parentId: loan.id,
    priorLoan: { lender: holder.id, amount: first.amount, valuation: first.value },
  };
  await save(s, child);
  loan.secondId = child.id;
  loan.decision = { at: now(), outcome: "offered", ...figures };
}

// ---------- settling transactions ----------
/** Check one open application against the chain and record the outcome. Runs under the application's lock. */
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
    } else if (now() - loan.updatedAt > PENDING_TIMEOUT_MS) {
      loan.status = "failed";
      loan.reason = "The transaction wasn't mined in time.";
      changed = true;
    }
  }

  // Blocked and not yet decided: decide now, automatically.
  if (loan.status === "blocked" && !loan.decision) {
    await autoDecide(s, cl, loan);
    changed = true;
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

  if (changed) await save(s, loan);
  return changed;
}

const isOpen = (l: Loan) => l.status === "pending" || l.release?.status === "pending" || (l.status === "blocked" && !l.decision);

/** Settle the open items in a list (a few at a time, so one slow RPC doesn't hold up the page). Updates the list in place. */
export async function settleMany(s: Store, loans: Loan[], limit = 12) {
  const c = config();
  if (!c.ok) return;
  const cl = clients();
  const open = loans.filter(isOpen).slice(0, limit);
  await Promise.all(
    open.map((l) =>
      withLock(s, l.id, async () => {
        // Re-read under the lock: another request may have settled it a moment ago.
        const fresh = await s.hget<Loan>(LOANS, l.id);
        if (!fresh) return;
        if (isOpen(fresh)) await settle(s, cl, fresh);
        Object.assign(l, fresh);
      }).catch(() => null),
    ),
  );
  // A decision may have created a second-charge offer: make sure the caller's list includes it.
  for (const l of [...loans]) {
    if (l.secondId && !loans.some((x) => x.id === l.secondId)) {
      const child = await s.hget<Loan>(LOANS, l.secondId);
      if (child) loans.push(child);
    }
  }
  loans.sort((a, b) => b.createdAt - a.createdAt);
}

// ---------- the borrower's side ----------
async function borrowerSigned(loan: Loan, action: string, signature: unknown) {
  if (typeof signature !== "string" || !isHex(signature)) return false;
  return verifyMessage({ address: loan.borrower, message: `SoleClaim demo: ${action} ${loan.id}`, signature }).catch(() => false);
}

/** A consent signature for a pledge must be fresh and well-formed (the contract checks the rest). */
function consentShape(body: any): { deadline: number; signature: Hex } | string {
  const deadline = Number(body?.deadline);
  const nowSec = Math.floor(now() / 1000);
  if (!Number.isInteger(deadline) || deadline < nowSec + 60 || deadline > nowSec + 3600) return "Consent deadline must be within the next hour.";
  if (typeof body.signature !== "string" || !isHex(body.signature) || body.signature.length !== 132) return "Signature must be 65 bytes.";
  return { deadline, signature: body.signature as Hex };
}

/** A borrower can have one signature in flight at a time (each signature uses the next nonce of their key). */
const inFlight = (l: Loan) => l.status === "pending" || l.status === "sending" || l.status === "ready";

async function apply(s: Store, body: any) {
  const c = config();
  if (!c.ok) return fail(503, "The demo lenders aren't connected yet.");
  const lender = c.active.find((l) => l.id === body?.lender);
  if (!lender) return fail(400, "Choose one of the verified lenders.");

  const company = clean(body.company, 60);
  const property = clean(body.property, 90);
  const title = clean(body.title, 20);
  const chargeDate = clean(body.chargeDate, 10);
  const value = money(body.value);
  const amount = money(body.amount);
  if (company.length < 2) return fail(400, "Add a (fictional) company name.");
  if (property.length < 3) return fail(400, "Add a (fictional) property address.");
  if (!/^[A-Za-z]{1,3}\s?\d{1,7}$/.test(title)) return fail(400, "Title numbers look like TGL 482193: up to 3 letters, then digits.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(chargeDate) || Number.isNaN(Date.parse(chargeDate))) return fail(400, "Give the charge date as a date.");
  if (!Number.isFinite(value) || value < 10_000 || value > 500_000_000) return fail(400, "Property value must be between £10,000 and £500m.");
  if (!Number.isFinite(amount) || amount < 1_000 || amount > value) return fail(400, "The loan must be at least £1,000 and no more than the property value.");
  if (unsafeText(`${company} ${property}`)) return fail(400, "Please keep names clean: this goes on the big screen.");

  const borrower = body.borrower;
  if (typeof borrower !== "string" || !isAddress(borrower)) return fail(400, "Borrower must be an address.");
  const consent = consentShape(body);
  if (typeof consent === "string") return fail(400, consent);

  const fps = fingerprintsFor(title, chargeDate);
  if (body.fingerprint !== fps.fingerprint || body.softFingerprint !== fps.softFingerprint)
    return fail(400, "The fingerprint doesn't match the title and date.");

  // The demo Land Registry: a title belongs to the first borrower key that uses it.
  const titleKey = normaliseTitle(title);
  const owner = await s.hget<{ owner: Address; at: number }>(TITLES, titleKey);
  if (owner && owner.owner.toLowerCase() !== borrower.toLowerCase())
    return fail(403, `${title.toUpperCase()} is registered to another borrower (${borrowerId(owner.owner)}). Only its owner can pledge it.`);

  // Fair use: per borrower key, and a cap for the whole room (everyone may share one Wi-Fi address).
  if ((await s.hit(`rl:b:${borrower.toLowerCase()}`, 600)) > 8) return fail(429, "That's a lot of loans! Wait a few minutes before the next one.");
  if ((await s.hit(`rl:all:${Math.floor(now() / 3_600_000)}`, 3600)) > 600) return fail(429, "The demo is at its hourly limit. Try again soon.");
  if ((await s.hlen(LOANS)) >= MAX_LOANS) return fail(503, "The demo is full. Ask the team to reset it.");

  const mine = (await allLoans(s)).filter((l) => l.borrower.toLowerCase() === borrower.toLowerCase());
  if (mine.some(inFlight)) return fail(409, "Your last signature is still being used (an application or a second charge being registered). Wait for it first.");

  if (!owner) await s.hset(TITLES, titleKey, { owner: borrower, at: now() });

  const ltv = amount / value;
  const loan: Loan = {
    id: newId(),
    createdAt: now(),
    updatedAt: now(),
    borrower: borrower as Address,
    company,
    property,
    title: title.toUpperCase(),
    chargeDate,
    rank: 1,
    value,
    amount,
    ltv,
    lender: lender.id,
    ...fps,
    status: "sending",
  };

  // 1. The lender's own credit check, off-chain. SoleClaim never sees or checks the value.
  if (ltv > lender.maxLtv + 1e-9) {
    loan.status = "declined";
    loan.decidedAt = now();
    loan.reason = `${lender.short} lends up to ${pct(lender.maxLtv)} of the property value. You asked for ${pct(ltv)} (${fmtGbp(amount)} of ${fmtGbp(value)}).`;
    await save(s, loan);
    return json({ loan: publicLoan(loan) });
  }

  // 1b. A new charge on a property that already has charges. The lender's system reads the chain first:
  //   - this exact charge already pledged -> send it anyway: SoleClaim blocks it and puts the attempt on the
  //     public record, then the equity check runs automatically (see autoDecide);
  //   - other charges on the title (chargesOnTitle > 0) -> ask those lenders' systems for their figures now,
  //     and only upload if the loan fits in the equity left (lowest valuation any lender used).
  const cl = clients();
  const onTitle = (await allLoans(s)).filter((l) => normaliseTitle(l.title) === titleKey && l.status === "approved");
  const [pledged, earlier] = await Promise.all([
    cl.publicClient.readContract({ address: cl.contract, abi: registryAbi, functionName: "checkPledge", args: [fps.fingerprint] }).then((r) => r[0]),
    cl.publicClient.readContract({ address: cl.contract, abi: registryAbi, functionName: "chargesOnTitle", args: [fps.softFingerprint] }).then((n) => n > 0n),
  ]).catch(() => [onTitle.some((l) => l.fingerprint === fps.fingerprint), onTitle.length > 0] as const);
  if (!pledged && earlier && onTitle.length) {
    const outstanding = onTitle.reduce((sum, l) => sum + l.amount, 0);
    const basis = Math.min(value, ...onTitle.map((l) => l.value));
    const available = Math.max(0, basis - outstanding);
    if (amount > available) {
      loan.status = "declined";
      loan.decidedAt = now();
      loan.reason = `${title.toUpperCase()} already has ${fmtGbp(outstanding)} of loans on it. You asked for ${fmtGbp(amount)}, but only ${fmtGbp(available)} is free (${fmtGbp(basis)} value minus ${fmtGbp(outstanding)}).`;
      loan.decision = { at: now(), outcome: "declined", reason: loan.reason, basis, outstanding, available };
      await save(s, loan);
      return json({ loan: publicLoan(loan) });
    }
  }

  // 2. The lender registers the pledge on-chain; SoleClaim answers whether this exact charge is already pledged.
  const lenderAddress = cl.wallet(lender.id).account.address;
  if (!(await consentMatches(cl, { fingerprint: fps.fingerprint, lender: lenderAddress, borrower: borrower as Address, ...consent })))
    return fail(400, "Your consent signature doesn't match this application.");

  await save(s, loan);
  await register(s, cl, loan, consent);
  return json({ loan: publicLoan(loan) });
}

/** The lender "uploads" a pledge: registerPledge from the lender's own wallet, with the borrower's consent. */
async function register(s: Store, cl: Clients, loan: Loan, consent: { deadline: number; signature: Hex }) {
  try {
    const args = [loan.fingerprint, loan.softFingerprint, loan.borrower, BigInt(consent.deadline), consent.signature] as const;
    loan.txHash = await sendAsLender(cl, loan.lender, { functionName: "registerPledge", args });
    loan.status = "pending";
  } catch (e) {
    loan.status = "failed";
    loan.reason = `The lender couldn't register it: ${revertReason(e)}`;
  }
  await save(s, loan);
}

async function borrowerAction(s: Store, body: any) {
  const found = await getLoan(s, body?.id);
  if (!found) return fail(404, "Application not found (the demo may have been reset).");
  const action = body.action as string;
  const lender = lenderById(found.lender);

  if (action === "consent") {
    // Signing a second-charge offer. The signature itself proves it's the borrower; the lender's system then
    // uploads the charge straight away.
    const consent = consentShape(body);
    if (typeof consent === "string") return fail(400, consent);
    const c = config();
    if (!c.ok) return fail(503, "The demo lenders aren't connected yet.");
    const cl = clients();
    const result = await withLock(
      s,
      found.id,
      async () => {
        const loan = (await s.hget<Loan>(LOANS, found.id))!;
        if (loan.status !== "offer") return fail(400, "There's no offer waiting for your signature.");
        const mine = (await allLoans(s)).filter((l) => l.borrower.toLowerCase() === loan.borrower.toLowerCase() && l.id !== loan.id);
        if (mine.some(inFlight)) return fail(409, "Wait for your other application to finish first.");
        const ok = await consentMatches(cl, { fingerprint: loan.fingerprint, lender: cl.wallet(loan.lender).account.address, borrower: loan.borrower, ...consent });
        if (!ok) return fail(403, "That signature isn't from the borrower on this offer.");
        loan.consent = { ...consent, at: now() };
        loan.status = "sending";
        loan.reason = undefined;
        await save(s, loan);
        await register(s, cl, loan, consent);
        return json({ loan: publicLoan(loan) });
      },
      20_000,
    );
    return result ?? fail(409, "Busy with this offer. Try again in a moment.");
  }

  if (!(await borrowerSigned(found, action, body.signature))) return fail(403, "Only the borrower who applied can do that.");

  if (action === "claim") {
    if (found.status !== "approved") return fail(400, "This loan isn't approved.");
    if (!found.claimedAt) {
      found.claimedAt = now();
      found.claimRef = `DEMO-${randomBytes(3).toString("hex").toUpperCase()}`;
      await save(s, found);
    }
    return json({ loan: publicLoan(found) });
  }

  if (action === "repay") {
    if (found.status !== "approved") return fail(400, `Only a loan sealed to ${lender?.short ?? "a lender"} can be repaid here.`);
    return startRelease(s, found, "borrower");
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

/** /api/loan: GET ?ids=a,b,c (your own applications, plus any offers made from them), POST apply / consent / claim / repay. */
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
    if (body.action === "apply") return await apply(s, body);
    return await borrowerAction(s, body);
  } catch (e) {
    return fail(500, `Something went wrong: ${scrub(String((e as Error)?.message ?? e)).slice(0, 160)}`);
  }
}

// ---------- the team dashboard ----------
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

async function teamAction(s: Store, body: any) {
  if (body.action === "login") return json({ ok: true });
  if (body.action === "reset") {
    if (body.confirm !== "RESET") return fail(400, "Confirm the reset.");
    await s.del(LOANS);
    await s.del(TITLES);
    return json({ ok: true });
  }

  const loan = await getLoan(s, body.id);
  if (!loan) return fail(404, "Application not found.");

  switch (body.action) {
    case "hide": {
      loan.hidden = Boolean(body.hidden);
      await save(s, loan);
      return json({ loan });
    }
    case "release": {
      if (loan.status !== "approved") return fail(400, "Only a sealed loan can be marked repaid.");
      return startRelease(s, loan, "team");
    }
  }
  return fail(400, "Unknown action.");
}

/** /api/team: GET the dashboard feed, POST team actions. Needs the team password. */
export async function teamEndpoint(request: Request) {
  const allowed = teamAllowed(request);
  if (allowed === "unset") return fail(503, "Set DASHBOARD_PASSWORD in Vercel to open the dashboard.");
  // Slow down guessing: a short pause on every wrong password.
  if (!allowed) {
    await sleep(800);
    return fail(401, "Wrong team password.");
  }
  const s = needStore();
  if (s instanceof Response) return s;

  if (request.method === "GET") {
    const loans = await allLoans(s);
    // settle() updates the loans in place, so there's no need to read them all again.
    await settleMany(s, loans, 16);
    return json({ loans: loans.slice(0, 400), total: loans.length, storage: s.kind, lenders: LENDERS, at: now() });
  }
  if (request.method !== "POST") return fail(405, "Use GET or POST.");
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail(400, "Send a JSON body.");
  try {
    return await teamAction(s, body);
  } catch (e) {
    return fail(500, `Something went wrong: ${scrub(String((e as Error)?.message ?? e)).slice(0, 160)}`);
  }
}
