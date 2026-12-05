// Small interactive explainers for the core ideas. All run in the browser, with no chain calls,
// and say so: the real thing is one click away on /demo and /borrow.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { chargeMessage, keyedFingerprint } from "../lib/fingerprint";

const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const short = (h: string) => (h.length > 14 ? `${h.slice(0, 8)}…${h.slice(-4)}` : h);

export const SAMPLE = { title: "TGL 482193", date: "2026-03-03", company: "Oakmere Lettings Ltd", property: "Unit 4, Riverside Works, Leamington" };

export function useFingerprint(title = SAMPLE.title, date = SAMPLE.date) {
  const [fp, setFp] = useState("");
  useEffect(() => {
    let live = true;
    keyedFingerprint(chargeMessage(title, date))
      .then((h) => live && setFp(h))
      .catch(() => live && setFp("0x(blocked by your browser)"));
    return () => {
      live = false;
    };
  }, [title, date]);
  return fp;
}

/* ---------------- Icons ---------------- */
const I = {
  home: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M10 21v-6h4v6" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ),
  cross: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  lock: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  ),
  pen: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20c3-1 5.5-3.5 7-6" />
      <path d="M14.5 4.5l5 5L10 19l-5.5 1 1-5.5z" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z" />
      <path d="m8.8 12.2 2.3 2.3 4.2-4.6" />
    </svg>
  ),
  eye: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  scale: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v16M6 20h12M5 8h14" />
      <path d="M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z" />
    </svg>
  ),
  coin: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 9.2c-.6-.8-1.6-1.2-2.6-1.2-1.6 0-2.7.9-2.7 2s1 1.6 2.7 2 2.8.9 2.8 2.1-1.2 2-2.8 2c-1.1 0-2.1-.5-2.7-1.3M12 6.5V8m0 8v1.5" />
    </svg>
  ),
};
export const Icon = I;

/* ---------------- 1. One property, two lenders ---------------- */
type SimState = "idle" | "sealed" | "blocked";

export function PledgeSim() {
  const fp = useFingerprint();
  const [state, setState] = useState<SimState>("idle");
  const [pulse, setPulse] = useState(0);
  const go = (s: SimState) => {
    setState(s);
    setPulse((p) => p + 1);
  };

  const hint =
    state === "idle"
      ? "Step 1 · Pledge the property to Northgate."
      : state === "sealed"
        ? "Step 2 · Now pledge the same property to Elm Street."
        : "Blocked. Elm Street sees it before any money moves.";

  return (
    <div className="glass sim" aria-label="Simulation: one property, two lenders">
      <div className="sim-top">
        <span className="sim-title">One property, two lenders</span>
        <span className="sim-tag">Simulation</span>
      </div>

      <div className="sim-asset">
        <span className="sim-asset-icon">{I.home}</span>
        <div>
          <b>{SAMPLE.property}</b>
          <span className="muted">
            Title {SAMPLE.title} · charge {SAMPLE.date}
          </span>
        </div>
      </div>

      <div className="sim-fp">
        <span>Fingerprint</span>
        <code>{fp ? short(fp) : "computing…"}</code>
      </div>

      <div key={pulse} className={`sim-slot is-${state}`} role="status">
        {state === "idle" && <span className="sim-slot-empty">Register: not pledged yet</span>}
        {state !== "idle" && (
          <span className="sim-slot-sealed">
            <span className="sim-ic ok">{I.check}</span> Sealed to <b>Northgate Capital</b>
          </span>
        )}
        {state === "blocked" && (
          <span className="sim-slot-blocked">
            <span className="sim-ic bad">{I.cross}</span> Elm Street's pledge blocked · recorded on the public chain
          </span>
        )}
      </div>

      <div className="sim-lenders">
        <button className="sim-lender" onClick={() => go("sealed")} disabled={state !== "idle"}>
          <span className="sim-dot" style={{ background: "#2562e1" }} />
          <span>
            <b>Northgate Capital</b>
            <span className="muted">Pledge as collateral</span>
          </span>
          <span className="sim-go">{state === "idle" ? "Pledge →" : "✓"}</span>
        </button>
        <button className={`sim-lender${state === "sealed" ? " is-next" : ""}`} onClick={() => go("blocked")} disabled={state !== "sealed"}>
          <span className="sim-dot" style={{ background: "#0ea5a4" }} />
          <span>
            <b>Elm Street Credit</b>
            <span className="muted">Pledge the same property</span>
          </span>
          <span className="sim-go">{state === "blocked" ? "✕" : "Pledge →"}</span>
        </button>
      </div>

      <div className="sim-foot">
        <span className={`sim-hint${state === "blocked" ? " bad" : ""}`}>{hint}</span>
        {state === "blocked" ? (
          <span className="sim-actions">
            <button className="link-btn" onClick={() => go("idle")}>
              Reset
            </button>
            <Link to="/borrow">Do it for real →</Link>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------- 2. What the chain sees ---------------- */
export function PrivacyLens() {
  const fp = useFingerprint();
  const [chain, setChain] = useState(true);
  const rows: [string, string][] = [
    ["Borrower", SAMPLE.company],
    ["Property", SAMPLE.property],
    ["Land Registry title", SAMPLE.title],
    ["Loan", "£510,000"],
    ["Valuation", "£850,000"],
  ];
  return (
    <div className="lens">
      <div className="seg" role="tablist" aria-label="Choose a view">
        <button role="tab" aria-selected={!chain} className={!chain ? "is-on" : ""} onClick={() => setChain(false)}>
          {I.eye} The lender's system
        </button>
        <button role="tab" aria-selected={chain} className={chain ? "is-on" : ""} onClick={() => setChain(true)}>
          {I.lock} The public chain
        </button>
      </div>
      <div className="lens-stage">
        <dl className="lens-record" aria-hidden={chain}>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className={`glass lens-glass${chain ? " is-on" : ""}`} aria-hidden={!chain}>
          <span className="lens-label">All anyone can read on-chain</span>
          <div className="lens-line">
            <span>Fingerprint</span>
            <code>{fp ? short(fp) : "…"}</code>
          </div>
          <div className="lens-line">
            <span>Sealed to</span>
            <code>Northgate · 0x9E76…80f4</code>
          </div>
          <div className="lens-line">
            <span>Borrower consent</span>
            <code className="ok-text">✓ signed</code>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 3. The equity check ---------------- */
export function EquityCheck() {
  const [value, setValue] = useState(800_000);
  const [lent, setLent] = useState(480_000);
  const [ask, setAsk] = useState(150_000);
  const free = Math.max(0, value - lent);
  const fits = ask <= free;
  const pct = (n: number) => `${Math.min(100, (n / value) * 100)}%`;

  const setV = (v: number) => {
    setValue(v);
    if (lent > v) setLent(v);
  };

  return (
    <div className="glass eq">
      <div className="eq-bar" aria-hidden>
        <span className="eq-lent" style={{ width: pct(lent) }}>
          <i>First loan</i>
        </span>
        <span className={`eq-ask ${fits ? "ok" : "bad"}`} style={{ left: pct(lent), width: pct(Math.min(ask, value - lent) || 0.0001) }} />
        {!fits && <span className="eq-over" />}
      </div>
      <div className="eq-legend">
        <span>
          <i className="sw lent" /> Already lent {gbp(lent)}
        </span>
        <span>
          <i className={`sw ${fits ? "ok" : "bad"}`} /> New loan {gbp(ask)}
        </span>
        <span className="muted">Value {gbp(value)}</span>
      </div>

      <div className="eq-controls">
        <label>
          <span>Property value</span>
          <b className="num">{gbp(value)}</b>
          <input type="range" min={200_000} max={2_000_000} step={10_000} value={value} onChange={(e) => setV(Number(e.target.value))} />
        </label>
        <label>
          <span>First lender's loan</span>
          <b className="num">{gbp(lent)}</b>
          <input type="range" min={0} max={value} step={10_000} value={lent} onChange={(e) => setLent(Number(e.target.value))} />
        </label>
        <label>
          <span>New loan asked for</span>
          <b className="num">{gbp(ask)}</b>
          <input type="range" min={10_000} max={value} step={10_000} value={ask} onChange={(e) => setAsk(Number(e.target.value))} />
        </label>
      </div>

      <div className={`eq-result ${fits ? "ok" : "bad"}`} role="status">
        <span className="sim-ic">{fits ? I.check : I.cross}</span>
        <div>
          <b>{fits ? "Approved as a second charge" : "Declined automatically"}</b>
          <span>
            {gbp(value)} − {gbp(lent)} = <b className="num">{gbp(free)}</b> free.{" "}
            {fits ? "The new loan fits, and ranks behind the first." : `The new loan is ${gbp(ask - free)} too big.`}
          </span>
        </div>
      </div>
    </div>
  );
}
