// Browser side of the interactive borrow demo.
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { makeFingerprints, signConsent } from "./demo";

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
  earlierCharges?: number;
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

const KEY = "soleclaim.borrowerKey.v1";
const IDS = "soleclaim.myLoans.v1";

const safeGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: the page still works for this visit */
  }
};

let memoryKey: Hex | null = null;
/** This browser's borrower key: made here, holds no money, only signs consent. Kept so your loans stay yours. */
export function borrowerAccount(): PrivateKeyAccount {
  let k = (safeGet(KEY) as Hex | null) ?? memoryKey;
  if (!k || !/^0x[0-9a-f]{64}$/i.test(k)) {
    k = generatePrivateKey();
    safeSet(KEY, k);
  }
  memoryKey = k;
  return privateKeyToAccount(k);
}

export function myLoanIds(): string[] {
  try {
    const v = JSON.parse(safeGet(IDS) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 30) : [];
  } catch {
    return [];
  }
}
function rememberLoan(id: string) {
  safeSet(IDS, JSON.stringify([id, ...myLoanIds().filter((x) => x !== id)].slice(0, 30)));
}
export function forgetLoans() {
  safeSet(IDS, "[]");
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `The server answered ${r.status}.`);
  return data as T;
}
const post = <T,>(path: string, body: unknown) =>
  call<T>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export async function fetchMyLoans(): Promise<Loan[]> {
  const ids = myLoanIds();
  if (!ids.length) return [];
  const { loans } = await call<{ loans: Loan[] }>(`/api/loan?ids=${ids.join(",")}`);
  return loans.sort((a, b) => b.createdAt - a.createdAt);
}

export type Application = {
  company: string;
  property: string;
  title: string;
  chargeDate: string;
  value: number;
  amount: number;
  lender: string;
  lenderAddress: Address;
};

/** Sign consent in this browser, then send the application to the lender. */
export async function applyForLoan(a: Application) {
  const borrower = borrowerAccount();
  const fp = await makeFingerprints(a.title, a.chargeDate);
  const { signature, deadline } = await signConsent(borrower, fp.fingerprint, a.lenderAddress);
  const { loan } = await post<{ loan: Loan }>("/api/loan", {
    action: "apply",
    ...a,
    borrower: borrower.address,
    fingerprint: fp.fingerprint,
    softFingerprint: fp.softFingerprint,
    deadline,
    signature,
  });
  rememberLoan(loan.id);
  return loan;
}

/** Claim, repay, or ask the holding lender: signed with the borrower key so only you can do it. */
export async function loanAction(id: string, action: "claim" | "repay" | "verify", extra: Record<string, unknown> = {}) {
  const signature = await borrowerAccount().signMessage({ message: `SoleClaim demo: ${action} ${id}` });
  const { loan } = await post<{ loan: Loan }>("/api/loan", { action, id, signature, ...extra });
  return loan;
}

// ---------- fictional starting values ----------
const NAMES = ["Harbourline", "Calder", "Brookfield", "Marlowe", "Ashgrove", "Kestrel", "Fenwick", "Riverside", "Oakmere", "Thornbury", "Larkspur", "Whitlow"];
const KINDS = ["Developments Ltd", "Property Holdings Ltd", "Estates Ltd", "Homes Ltd", "Commercial Ltd", "Lettings Ltd"];
const STREETS = ["Quayside", "Mill Lane", "Castle Street", "Canal Wharf", "Station Road", "Market Square", "Victoria Terrace", "Priory Walk"];
const TOWNS = ["Coventry", "Leamington Spa", "Warwick", "Birmingham", "Kenilworth", "Rugby", "Stratford-upon-Avon", "Solihull"];
const PREFIX = ["WK", "WM", "TGL", "NGL", "MX", "EGL"];
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export function suggestApplication() {
  const value = (Math.floor(Math.random() * 36) + 4) * 50_000; // £200k to £1.95m
  return {
    company: `${pick(NAMES)} ${pick(KINDS)}`,
    property: `${Math.floor(Math.random() * 180) + 1} ${pick(STREETS)}, ${pick(TOWNS)}`,
    title: `${pick(PREFIX)} ${Math.floor(100000 + Math.random() * 900000)}`,
    chargeDate: new Date().toISOString().slice(0, 10),
    value,
    amount: Math.round((value * 0.6) / 5000) * 5000,
  };
}
