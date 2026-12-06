// The guided demo on /borrow: a coach that walks a visitor through the idea in under a minute, with
// nobody presenting. It reads the page's real state (the visitor's applications and what is filled in)
// rather than following fixed slides, so it always shows the right next step:
//   1. apply for a loan          -> sealed on the chain (the wait explains how SoleClaim works)
//   2. be the fraudster          -> the same property to the other lender (the wait explains the business model)
//   3. check it on Etherscan     -> blocked, and the attempt is on the public record
//   4. done
// The step's button is highlighted on the page (data-guide="...") and the rest is blurred.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { lenderById, type LenderInfo } from "../content/lenders";
import type { Loan } from "../content/loan-types";
import { explorer } from "../lib/net";
import { bringIntoView, Spotlight } from "./Spotlight";

const KEY = "soleclaim-guide"; // "on" | "off" | "done"

export function guideState(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
export function setGuideState(v: "on" | "off" | "done") {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* fine: the guide just won't remember */
  }
}

// Applications made before the guide started are left out of it, so a returning visitor starts at step 1.
const SKIP = "soleclaim-guide-skip";
export function guideSkip(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SKIP) || "[]");
  } catch {
    return [];
  }
}
// Whether they have opened their record on Etherscan (step 4), so a reload doesn't ask again.
const CHECKED = "soleclaim-guide-checked";
function readChecked() {
  try {
    return localStorage.getItem(CHECKED) === "1";
  } catch {
    return false;
  }
}

export function startGuide(existingIds: string[]) {
  setGuideState("on");
  try {
    localStorage.removeItem(CHECKED);
    localStorage.setItem(SKIP, JSON.stringify(existingIds));
  } catch {
    /* fine */
  }
}

export type Prefill = "fraud" | "second" | null;

type Props = {
  loans: Loan[];
  busy: boolean;
  prefill: Prefill;
  lender: LenderInfo; // the lender chosen in the form
  canSecond: boolean;
  onFraud: () => void;
  onSecond: () => void;
  onFixLtv: () => void;
  onNew: () => void;
  onClose: (why: "off" | "done") => void;
};

type Step = {
  milestone: 1 | 2 | 3 | 4;
  tone?: "ok" | "bad" | "wait";
  title: string;
  body: string;
  /** The explanation under the instruction: what's going on, or (during the waits) how SoleClaim works and how it makes money. */
  why?: string;
  /** Its heading, if not "What's happening". */
  whyTitle?: string;
  target?: string; // data-guide value to highlight
  /** The arrow's label, if not "Click here". */
  label?: string;
  action?: { label: string; run: () => void };
  /** The transaction behind this step, on Etherscan. */
  tx?: string;
  /** Something else to keep clear of the blur, e.g. the card with the result. */
  context?: string;
};

type Ctx = Props & { checked: boolean; onChecked: () => void; tap: string };

function stepFor(p: Ctx): Step {
  const s = baseStep(p);
  const L = p.loans[0];
  const tx = L?.txHash && L.status !== "sending" && L.status !== "pending" ? explorer.tx(L.txHash) : undefined;
  const withCtx =
    s.target && !s.context && s.target !== "apply" && s.target !== "accept" && L ? { ...s, context: ".loan-card.is-latest" } : s;
  // The panel's own Etherscan link, except on the step that points at the one on the card.
  return tx && s.tone !== "wait" && s.target !== "etherscan" ? { ...withCtx, tx: `${tx}#eventlog` } : withCtx;
}

// The guide fits in a minute: apply, be the fraudster, see the attempt on Etherscan, done. The two
// blockchain waits (about 15 seconds each on Sepolia) explain how SoleClaim works and how it makes money.
function baseStep(p: Ctx): Step {
  const L = p.loans[0];
  const lender = lenderById(L?.lender);
  const holder = lenderById(L?.holder);
  const Tap = p.tap;
  const tap = p.tap.toLowerCase();
  const pledged = p.loans.some((l) => l.status === "approved" || l.status === "released");

  if (p.busy || (L && (L.status === "sending" || L.status === "pending" || L.status === "ready")))
    return pledged
      ? {
          milestone: 2,
          tone: "wait",
          title: "Checking the register…",
          body: `${lender?.short ?? p.lender.short} is sending the same property to the SoleClaim contract. About 15 seconds: watch what it says.`,
          whyTitle: "How we make money",
          why: "Lenders pay a yearly plan sized by their loan book: free under £25m, then £5,000 to £75,000 a year. Auditors and loan-book buyers pay per check. Borrowers pay nothing, and registering a loan is never charged, so lenders register every loan.",
        }
      : {
          milestone: 1,
          tone: "wait",
          title: "Recording your pledge…",
          body: `${lender?.short ?? p.lender.short} is recording your loan in the SoleClaim register on the blockchain. About 15 seconds.`,
          whyTitle: "How it works",
          why: "The solution is one shared register that every lender uses. Each loan is recorded as a fingerprint of the property, so the next lender who sees that property knows it's already taken, without seeing anyone else's customers.",
        };

  if (!L)
    return {
      milestone: 1,
      title: "Borrow against a made-up property",
      body: `We've filled in a fictional company and property. ${Tap} Apply to borrow from ${p.lender.short}.`,
      whyTitle: "The problem",
      why: "A borrower can pledge the same property to two lenders, and neither lender can see it. SoleClaim is a shared register where each property can only be pledged once.",
      target: "apply",
    };

  if (L.status === "failed")
    return { milestone: 1, tone: "bad", title: "That one didn't go through", body: L.reason ?? "Try again with a fresh property.", target: "apply", action: { label: "Use a new property", run: p.onNew } };

  if (L.status === "declined" && !L.decision)
    return {
      milestone: pledged ? 2 : 1,
      tone: "bad",
      title: "Declined by the lender's own check",
      body: `You asked for more than ${lender?.short} lends against that value. Lower the loan and apply again.`,
      why: "Each lender still sets its own rules. SoleClaim only answers one question: is this already pledged?",
      target: "apply",
      action: { label: "Lower my loan", run: p.onFixLtv },
    };

  if (L.status === "approved" && L.rank === 1 && !L.earlierCharges && !p.checked) {
    if (p.prefill === "fraud")
      return {
        milestone: 2,
        title: `Now ${tap} Apply`,
        body: `Same property, now to ${p.lender.short}, as if the first loan didn't exist. ${p.lender.short} can't see ${lender?.short}'s customers.`,
        target: "apply",
      };
    return {
      milestone: 2,
      tone: "ok",
      title: "Sealed on the blockchain",
      body: `${L.title} is now pledged to ${lender?.short}. Now be the fraudster: pledge it again to the other lender.`,
      why: "That's double pledging. In real cases it has cost lenders billions, because no lender could see what was already pledged elsewhere.",
      target: "fraud",
      action: { label: "Be the fraudster", run: p.onFraud },
    };
  }

  const caught = L.status === "blocked" || L.status === "offer" || (L.status === "declined" && !!L.decision);
  if (caught && !p.checked) {
    const why = "Anyone can read the register, but only fingerprints and IDs are public. The company, the property and the amount stay with the lender.";
    const body = `The contract told ${lender?.short} that ${L.title} is already pledged to ${holder?.short ?? "another lender"}, before any money moved.`;
    return L.txHash && explorer.tx(L.txHash)
      ? {
          milestone: 3,
          tone: "bad",
          title: "Blocked, and on the public record",
          body: `${body} ${Tap} See it on Etherscan: the attempt is recorded for good, with the borrower's signature.`,
          why,
          target: "etherscan",
          context: ".loan-card.is-latest .receipt",
        }
      : {
          milestone: 3,
          tone: "bad",
          title: "Blocked, and on the public record",
          body: `${body} This box is the record; on the live site it opens on Etherscan.`,
          why,
          target: "receipt",
          label: "Look here",
          action: { label: "Next", run: p.onChecked },
        };
  }

  return {
    milestone: 4,
    tone: "ok",
    title: "That's SoleClaim",
    body: "One asset, one claim: your first pledge was sealed, the second was blocked automatically, and the attempt is public for good. Lenders pay a yearly plan; borrowers pay nothing.",
    action: { label: "Finish", run: () => p.onClose("done") },
  };
}

export function Guide(props: Props) {
  const [checked, setChecked] = useState(() => readChecked());
  const onChecked = () => {
    setChecked(true);
    try {
      localStorage.setItem(CHECKED, "1");
    } catch {
      /* fine */
    }
  };
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const step = stepFor({ ...props, checked, onChecked, tap: touch ? "Tap" : "Click" });
  const [min, setMin] = useState(false);

  // Opening the record on Etherscan (a new tab) moves the guide on, ready for when they come back.
  useEffect(() => {
    if (step.target !== "etherscan") return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-guide="etherscan"]')) setTimeout(onChecked, 400);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [step.target]);

  // Highlight the button this step is about, and bring it into view.
  useEffect(() => {
    if (!step.target || min) return;
    const el = document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`);
    if (!el) return;
    el.classList.add("guide-pulse");
    const t = setTimeout(() => bringIntoView(el, step.context ? document.querySelector(step.context) : null), 120);
    return () => {
      clearTimeout(t);
      el.classList.remove("guide-pulse");
    };
  }, [step.target, step.title, min]);

  // Esc tucks the guide away (and lifts the blur).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMin(true);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const show = () => {
    const el = step.target ? document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`) : null;
    if (el) bringIntoView(el, step.context ? document.querySelector(step.context) : null);
  };

  if (min)
    return (
      <button className="guide-pill glass" onClick={() => setMin(false)} aria-label="Open the guide">
        <span className="guide-pill-dot" /> Guide · step {step.milestone} of 4
      </button>
    );

  return (
    <>
      {step.target && <Spotlight selector={`[data-guide="${step.target}"]`} context={step.context} label={step.label ?? (touch ? "Tap here" : "Click here")} />}
      <aside className={`guide glass tone-${step.tone ?? "info"}`} role="dialog" aria-label="Guided demo" aria-live="polite">
        <div className="guide-top">
          <ol className="guide-steps" aria-label={`Step ${step.milestone} of 4`}>
            {["Apply", "Cheat", "Check", "Done"].map((s, i) => (
              <li key={s} className={i + 1 < step.milestone ? "is-done" : i + 1 === step.milestone ? "is-now" : ""}>
                <span>{i + 1}</span> {s}
              </li>
            ))}
          </ol>
          <button className="guide-x" onClick={() => setMin(true)} aria-label="Minimise the guide" title="Minimise (Esc)">
            –
          </button>
        </div>
        <p className="guide-title">
          {step.tone === "wait" && <span className="spin" aria-hidden />} {step.title}
        </p>
        <p className="guide-body">{step.body}</p>
        {step.why && (
          <p className="guide-why">
            <b>{step.whyTitle ?? "What's happening"}</b>
            {step.why}
          </p>
        )}
        {step.tx && (
          <a className="guide-tx" href={step.tx} target="_blank" rel="noreferrer">
            <span className="rc-dot" aria-hidden /> See your fingerprint on Etherscan ↗
          </a>
        )}
        <div className="guide-actions">
          {step.action ? (
            <button className="btn btn-primary btn-sm" onClick={step.action.run}>
              {step.action.label} {step.action.label !== "Finish" && <span className="arrow" aria-hidden>→</span>}
            </button>
          ) : (
            step.target && (
              <button className="btn btn-ghost btn-sm" onClick={show}>
                Show me
              </button>
            )
          )}
          <span className="guide-spacer" />
          {step.milestone === 4 ? (
            <Link to="/?tour=1" className="guide-skip">Take the website tour →</Link>
          ) : (
            <button className="guide-skip" onClick={() => props.onClose("off")}>
              Skip the guide
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
