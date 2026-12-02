import { parseEventLogs, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { registryAbi } from "./abi";
import { chain, contractAddress, publicClient } from "./chain";
import { chargeMessage, keyedFingerprint, normaliseTitle } from "./fingerprint";

export type LenderId = "northgate" | "elmstreet";
export type RelayerStatus = {
  configured: boolean;
  ready?: boolean;
  error?: string;
  lenders?: { id: LenderId; address: Address; approved: boolean; balanceEth: string; funded: boolean }[];
};

const TITLE_PREFIXES = ["TGL", "NGL", "MX", "EGL", "SY", "BK"];

/** A fictional Land Registry-style title and today's date, unique enough per visit. */
export function newCharge() {
  const prefix = TITLE_PREFIXES[Math.floor(Math.random() * TITLE_PREFIXES.length)];
  const digits = String(Math.floor(100000 + Math.random() * 900000));
  return { title: `${prefix} ${digits}`, chargeDate: new Date().toISOString().slice(0, 10) };
}

export async function makeFingerprints(title: string, chargeDate: string) {
  const message = chargeMessage(title, chargeDate);
  const softMessage = `UKTITLE|${normaliseTitle(title)}`;
  const [fingerprint, softFingerprint] = await Promise.all([keyedFingerprint(message), keyedFingerprint(softMessage)]);
  return { message, softMessage, fingerprint, softFingerprint };
}

/** The borrower's key for this run. Made in this browser, holds no money, used only to sign consent. */
export function newBorrower(): PrivateKeyAccount {
  return privateKeyToAccount(generatePrivateKey());
}

export async function getStatus(): Promise<RelayerStatus> {
  const r = await fetch("/api/status");
  if (r.status === 404) return { configured: false, error: "The relayer is not running here." };
  return r.json();
}

export async function signConsent(borrower: PrivateKeyAccount, fingerprint: Hex, lender: Address, minutes = 15) {
  if (!contractAddress) throw new Error("The contract is not deployed yet.");
  const nonce = await publicClient.readContract({ address: contractAddress, abi: registryAbi, functionName: "nonces", args: [borrower.address] });
  const deadline = Math.floor(Date.now() / 1000) + minutes * 60;
  const signature = await borrower.signTypedData({
    domain: { name: "SoleClaim", version: "1", chainId: chain.id, verifyingContract: contractAddress },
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
    message: { fingerprint, lender, borrower: borrower.address, nonce, deadline: BigInt(deadline) },
  });
  return { signature, deadline, nonce };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `The relayer answered ${r.status}.`);
  return data as T;
}

export function submitPledge(body: {
  lender: LenderId;
  fingerprint: Hex;
  softFingerprint: Hex;
  borrower: Address;
  deadline: number;
  signature: Hex;
}) {
  return post<{ txHash: Hex; lender: Address; expectSealed: boolean }>("/api/pledge", body);
}

export function submitRelease(fingerprint: Hex) {
  return post<{ txHash: Hex; lender: Address }>("/api/release", { fingerprint });
}

/** Wait for a transaction and decode its events. (No extra block lookup: public RPCs behind the
 *  fallback can lag a block behind each other, and the page doesn't need the block's timestamp.) */
export async function waitForTx(hash: Hex) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000, retryCount: 20 });
  const events = parseEventLogs({ abi: registryAbi, logs: receipt.logs });
  return { receipt, events };
}

export async function checkPledge(fingerprint: Hex) {
  if (!contractAddress) throw new Error("The contract is not deployed yet.");
  const [pledged, lender, borrower, sealedAt, attempts] = await publicClient.readContract({
    address: contractAddress,
    abi: registryAbi,
    functionName: "checkPledge",
    args: [fingerprint],
  });
  return { pledged, lender, borrower, sealedAt, attempts };
}
