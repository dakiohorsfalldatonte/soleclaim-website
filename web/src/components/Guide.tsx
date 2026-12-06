// The guided demo on /borrow: a small coach that walks a visitor through the whole idea in about
// two minutes, with nobody presenting. It reads the page's real state (the visitor's applications
// and what is filled in) rather than following fixed slides, so it always shows the right next step:
//   1. apply for a loan          -> sealed on the chain
//   2. be the fraudster          -> the same property to the other lender: blocked
//   3. borrow the equity left    -> approved automatically as a second charge
//   4. done
// The step's button is highlighted on the page (data-guide="...").
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { lenderById, type LenderInfo } from "../content/lenders";
import type { Loan } from "../content/loan-types";
import { explorer, networkLabel } from "../lib/net";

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
export function startGuide(existingIds: string[]) {
  setGuideState("on");
  try {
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
  target?: string; // data-guide value to highlight
  action?: { label: string; run: () => void };
  /** The transaction behind this step, on Etherscan. */
  tx?: string;
  /** Something else to keep clear of the blur, e.g. the card with the result. */
  context?: string;
};

function stepFor(p: Props): Step {
  const s = baseStep(p);
  const L = p.loans[0];
  const tx = L?.txHash && L.status !== "sending" && L.status !== "pending" ? explorer.tx(L.txHash) : undefined;
  const withCtx = s.target && s.target !== "apply" && s.target !== "accept" && L ? { ...s, context: ".loan-card.is-latest" } : s;
  return tx && s.tone !== "wait" ? { ...withCtx, tx: `${tx}#eventlog` } : withCtx;
}

function baseStep(p: Props): Step {
  const L = p.loans[0];
  const lender = lenderById(L?.lender);
  const holder = lenderById(L?.holder);
  // Once a fraud attempt has been blocked and decided, the next blocked application is the honest
  // equity loan (same property, so it is blocked first and then offered as a second charge).
  const pastFraud = p.loans.some((l) => l !== L && l.decision && (l.status === "blocked" || l.status === "declined"));

  if (p.busy || (L && (L.status === "sending" || L.status === "pending" || L.status === "ready")))
    return {
      milestone: !L || L.rank === 1 ? (p.loans.some((l) => l.status === "approved") ? 2 : 1) : 3,
      tone: "wait",
      title: "Going on the blockchain…",
      body: `${lender?.short ?? p.lender.short} is registering the pledge on ${networkLabel}. It takes about 15 seconds, and your application is on the big screen right now.`,
    };

  if (!L)
    return {
      milestone: 1,
      title: "Borrow against a made-up property",
      body: `We've filled in a fictional company and property for you, so just tap Apply. ${p.lender.short} checks the value; SoleClaim only ever sees a fingerprint.`,
      target: "apply",
    };

  if (L.status === "failed")
    return { milestone: 1, tone: "bad", title: "That one didn't go through", body: L.reason ?? "Try again with a fresh property.", target: "apply", action: { label: "Use a new property", run: p.onNew } };

  if (L.status === "declined" && !L.decision)
    return {
      milestone: p.loans.some((l) => l.status === "approved") ? 2 : 1,
      tone: "bad",
      title: "Declined by the lender's own check",
      body: `You asked for more than ${lender?.short} lends against that value. That's the lender's job, not SoleClaim's. Lower the loan and apply again.`,
      target: "apply",
      action: { label: "Lower my loan", run: p.onFixLtv },
    };

  if (L.status === "approved" && L.rank === 1 && !L.earlierCharges) {
    if (p.prefill === "fraud")
      return {
        milestone: 2,
        title: "Now tap Apply",
        body: `Same property, same charge date, but this time to ${p.lender.short}, as if the first loan didn't exist. Watch what happens.`,
        target: "apply",
      };
    return {
      milestone: 2,
      tone: "ok",
      title: "Approved, and sealed on the chain",
      body: `${L.title} is now pledged to ${lender?.short}. Now be the fraudster: pledge the same property to the other lender for a big loan.`,
      target: "fraud",
      action: { label: "Be the fraudster", run: p.onFraud },
    };
  }

  if (L.status === "blocked" && !L.decision)
    return pastFraud
      ? { milestone: 3, tone: "wait", title: "Checking the equity left…", body: `${holder?.short}'s system is confirming its loan, so ${lender?.short} can see how much of the value is still free.` }
      : { milestone: 2, tone: "wait", title: "Blocked! Checking the equity…", body: `${L.title} is already pledged to ${holder?.short}. The lenders' systems are comparing figures automatically.` };

  if (L.status === "blocked" && L.decision?.outcome === "offered")
    return { milestone: 3, tone: "wait", title: "It fits: preparing your offer…", body: `${lender?.short} is approving it as a second charge. Your offer appears in a moment.` };

  if ((L.status === "blocked" && L.decision?.outcome === "declined") || (L.status === "declined" && L.decision)) {
    if (p.prefill === "second")
      return { milestone: 3, title: "Now tap Apply", body: `This loan fits in the equity left, so ${p.lender.short}'s system should approve it as a second charge, behind the first loan.`, target: "apply" };
    return {
      milestone: 3,
      tone: "bad",
      title: "Blocked: that's SoleClaim working",
      body: `${lender?.short} saw the property was already pledged before any money moved, and the attempt is now on the public record.${p.canSecond ? " Last step: borrow honestly against the equity that's left." : ""}`,
      target: p.canSecond ? "second" : undefined,
      action: p.canSecond ? { label: "Borrow the equity left", run: p.onSecond } : { label: "Finish", run: () => p.onClose("done") },
    };
  }

  if (L.status === "offer")
    return {
      milestone: 3,
      tone: "ok",
      title: "Approved automatically: sign to accept",
      body: `It fits in the equity left, so ${lender?.short} offers it as a second charge. Your signature lets it register this one charge.`,
      target: "accept",
    };

  if (L.status === "approved" || L.status === "released")
    return {
      milestone: 4,
      tone: "ok",
      title: "That's the whole idea",
      body: "You sealed a pledge, were blocked as a fraudster, and borrowed against the equity left: all on a public blockchain, all decided automatically, and no lender saw another's books.",
      action: { label: "Finish", run: () => p.onClose("done") },
    };

  return { milestone: 1, title: "Borrow against a made-up property", body: "Tap Apply to start.", target: "apply" };
}

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (el: Element | null, pad = 8): Box | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
};
const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5);
/** A rounded rectangle, as an SVG path (a hole in the blur). */
function hole({ x, y, w, h }: Box, r = 14) {
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/** Blurs and dims the page except the button to press (and the result it follows), with an arrow pointing at it.
 *  The page stays scrollable, and the clear area stays clickable: the blur doesn't catch clicks there. */
function Spotlight({ target, context, label }: { target: string; context?: string; label: string }) {
  const [boxes, setBoxes] = useState<{ t: Box | null; c: Box | null; vw: number; vh: number }>({ t: null, c: null, vw: 0, vh: 0 });
  const last = useRef(boxes);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = boxOf(document.querySelector(`[data-guide="${target}"]`));
      const c = context ? boxOf(document.querySelector(context), 6) : null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const prev = last.current;
      if (!same(t, prev.t) || !same(c, prev.c) || vw !== prev.vw || vh !== prev.vh) {
        last.current = { t, c, vw, vh };
        setBoxes(last.current);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [target, context]);

  const { t, c, vw, vh } = boxes;
  if (!t) return null;
  const onScreen = (b: Box) => b.y + b.h > 0 && b.y < vh;
  const d = `M0 0H${vw}V${vh}H0Z ${hole(t)} ${c && onScreen(c) && !overlaps(c, t) ? hole(c, 18) : ""}`;
  // The arrow sits above the button, pointing down, unless there's no room above it.
  const above = t.y > 120;
  const cx = Math.min(Math.max(t.x + t.w / 2, 40), vw - 40);
  return (
    <>
      <div className="tour-veil" style={{ clipPath: `path(evenodd, "${d}")` }} aria-hidden />
      <div className="tour-ring" style={{ left: t.x, top: t.y, width: t.w, height: t.h }} aria-hidden />
      {onScreen(t) && (
        <div className={`tour-arrow ${above ? "is-above" : "is-below"}`} style={{ left: cx, top: above ? t.y - 6 : t.y + t.h + 6 }} aria-hidden>
          <span className="tour-label">{label}</span>
          <svg viewBox="0 0 24 40" width="24" height="40">
            <path d="M12 2v32M3 25l9 10 9-10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </>
  );
}
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Bring an element into the clear part of the screen (above the guide's sheet on a phone). */
function bringIntoView(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  // Keep it clear of the guide itself (the sheet on a phone, the corner panel on a laptop).
  const g = document.querySelector(".guide")?.getBoundingClientRect();
  const under = g && r.right > g.left && r.left < g.right;
  const top = 90;
  const bottom = (under ? g.top : window.innerHeight) - 40;
  if (r.top >= top + 40 && r.bottom <= bottom) return;
  const want = Math.max(top + 50, top + (bottom - top - r.height) * 0.5);
  window.scrollTo({ top: window.scrollY + r.top - want, behavior: "smooth" });
}

export function Guide(props: Props) {
  const step = stepFor(props);
  const [min, setMin] = useState(false);
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

  // Highlight the button this step is about, and bring it into view.
  useEffect(() => {
    if (!step.target || min) return;
    const el = document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`);
    if (!el) return;
    el.classList.add("guide-pulse");
    const t = setTimeout(() => bringIntoView(el), 120);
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
    if (el) bringIntoView(el);
  };

  if (min)
    return (
      <button className="guide-pill glass" onClick={() => setMin(false)} aria-label="Open the guide">
        <span className="guide-pill-dot" /> Guide · step {step.milestone} of 4
      </button>
    );

  return (
    <>
      {step.target && <Spotlight target={step.target} context={step.context} label={touch ? "Tap here" : "Click here"} />}
      <aside className={`guide glass tone-${step.tone ?? "info"}`} role="dialog" aria-label="Guided demo" aria-live="polite">
        <div className="guide-top">
          <ol className="guide-steps" aria-label={`Step ${step.milestone} of 4`}>
            {["Apply", "Cheat", "Equity", "Done"].map((s, i) => (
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
            <Link to="/how-it-works" className="guide-skip">How it works →</Link>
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
