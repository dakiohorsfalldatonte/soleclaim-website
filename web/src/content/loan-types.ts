// Shape of a demo loan application, shared by the browser and the relayer.
import type { Address, Hex } from "viem";

export type LoanStatus =
  | "declined" // the lender's own credit check said no (nothing goes on-chain)
  | "offer" // a second-charge offer from a lender, waiting for the borrower's signature
  | "ready" // the borrower signed the offer; waiting for the lender to register it
  | "sending"
  | "pending"
  | "approved"
  | "blocked"
  | "failed"
  | "released";

/** The holding lender's signed answer to "do you have a loan on this, and how much of the value is it?" */
export type HolderAnswer = {
  hasLoan: boolean;
  loanAmount: number;
  valuation: number;
  /** loanAmount / valuation */
  share: number;
};

export type Loan = {
  id: string;
  createdAt: number;
  updatedAt: number;
  borrower: Address;
  company: string;
  property: string;
  title: string;
  chargeDate: string;
  /** 1 for a first charge; 2+ for a second charge a lender registers with the first lender's agreement. */
  rank: number;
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
  /** Lender-to-lender check on a blocked application. Only the asking lender can open it. */
  verify?: {
    requestedAt: number;
    askedBy: string;
    note?: string;
    status: "requested" | "approved" | "declined";
    decidedAt?: number;
    by?: "lender" | "auto";
    answer?: HolderAnswer;
    statement?: string;
    signature?: Hex;
    signer?: Address;
  };
  /**
   * The automatic decision on a blocked application: lend as a second charge only if the loan fits in the
   * equity left. basis = the lower of this lender's and the first lender's valuation; outstanding = every loan
   * still sealed on the title; available = basis - outstanding.
   */
  decision?: { at: number; outcome: "offered" | "declined"; reason?: string; basis?: number; outstanding?: number; available?: number };
  /** A second-charge offer made from this blocked application. */
  secondId?: string;
  /** For a second-charge offer: the blocked application it came from, and the first lender's figures. */
  parentId?: string;
  priorLoan?: { lender: string; amount: number; valuation: number };
  /** The borrower's signed consent for an offer, kept until the lender registers it. */
  consent?: { deadline: number; signature: Hex; at: number };
  release?: { requestedAt: number; by: "borrower" | "team"; status: "pending" | "done" | "failed"; txHash?: Hex; at?: number; reason?: string };
  hidden?: boolean;
};

/** A short, readable ID for a borrower key (the key itself never leaves the borrower's phone). */
export const borrowerId = (address: string) => `BRW-${address.slice(2, 8).toUpperCase()}`;

/** How long the holding lender has to answer before the answer counts as no. */
export const VERIFY_TIMEOUT_MS = 5 * 60 * 1000;
