import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Guide, guideSkip, guideState, setGuideState, startGuide, type Prefill } from "../components/Guide";
import { claimLanding, landedOn } from "../lib/landing";
import type { Address } from "viem";
import { LENDERS, lenderById, type LenderInfo } from "../content/lenders";
import { acceptOffer, applyForLoan, borrowerAccount, borrowerId, fetchMyLoans, loanAction, suggestApplication, type Loan } from "../lib/borrow";
import { getStatus, type RelayerStatus } from "../lib/demo";
import { contractAddress, explorer, networkLabel, shortHex } from "../lib/chain";
import "../styles/demo.css";
import "../styles/borrow.css";

const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Form = ReturnType<typeof suggestApplication> & { lender: string };
type Stage = "idle" | "sign" | "send" | "chain";

/** "What went on the blockchain": what was hashed, the transaction and its block, with Etherscan links. */
function ChainReceipt({ loan, lenderAddress }: { loan: Loan; lenderAddress?: string }) {
  const [copied, setCopied] = useState("");
  if (!loan.txHash) return null;
  const blocked = loan.status === "blocked";
  const pending = loan.status === "sending" || loan.status === "pending" || loan.status === "ready";
  const txUrl = explorer.tx(loan.txHash);
  const copy = (v: string) => {
    navigator.clipboard?.writeText(v).then(() => {
      setCopied(v);
      setTimeout(() => setCopied(""), 1500);
    });
  };
  const Hash = ({ v, href }: { v: string; href?: string }) => (
    <span className="rc-hash">
      {href ? (
        <a className="mono" href={href} target="_blank" rel="noreferrer" title={v}>
          {shortHex(v, 10, 8)} ↗
        </a>
      ) : (
        <span className="mono" title={v}>{shortHex(v, 10, 8)}</span>
      )}
      <button type="button" className="rc-copy" onClick={() => copy(v)} aria-label="Copy">
        {copied === v ? "Copied" : "Copy"}
      </button>
    </span>
  );
  return (
    <section className="receipt" aria-label="On the blockchain" data-guide="receipt">
      <header className="rc-head">
        <span className="rc-chain"><span className="rc-dot" aria-hidden /> On the blockchain · {networkLabel}</span>
        {pending ? <span className="muted small"><span className="spin" aria-hidden /> Waiting for a block…</span> : loan.block && <span className="muted small">Block #{Number(loan.block).toLocaleString("en-GB")}</span>}
      </header>

      <div className="rc-hashed">
        <span className="rc-in mono">{loan.title} · {loan.chargeDate}{loan.rank > 1 ? ` · charge ${loan.rank}` : ""}</span>
        <span className="rc-arrow" aria-hidden>→ hashed →</span>
        <span className="rc-out mono" title={loan.fingerprint}>{shortHex(loan.fingerprint, 8, 6)}</span>
      </div>
      <p className="rc-note">
        Only this fingerprint went on-chain. Your company name, address and figures did not: they stay with the lender.
      </p>

      {txUrl && (
        <a className="btn btn-ghost btn-sm rc-open" href={`${txUrl}#eventlog`} target="_blank" rel="noreferrer" data-guide="etherscan">
          See it on Etherscan <span aria-hidden>↗</span>
        </a>
      )}
      {txUrl && (
        <p className="rc-note">
          On Etherscan, open <b>Logs</b>: the <span className="mono">{blocked ? "DoublePledgeAttempt" : "Pledged"}</span> event carries this
          fingerprint{blocked ? ", so the attempt is on the public record for good" : ""}.
        </p>
      )}

      <dl className="rc-rows">
        <dt>Fingerprint</dt>
        <dd><Hash v={loan.fingerprint} /></dd>
        <dt>Transaction</dt>
        <dd><Hash v={loan.txHash} href={txUrl} /></dd>
        {loan.block && (
          <>
            <dt>Block</dt>
            <dd>
              {explorer.block(BigInt(loan.block)) ? (
                <a className="mono" href={explorer.block(BigInt(loan.block))} target="_blank" rel="noreferrer">#{Number(loan.block).toLocaleString("en-GB")} ↗</a>
              ) : (
                <span className="mono">#{Number(loan.block).toLocaleString("en-GB")}</span>
              )}
            </dd>
          </>
        )}
        <dt>Your public ID</dt>
        <dd><Hash v={loan.borrower} href={explorer.address(loan.borrower)} /></dd>
        {lenderAddress && (
          <>
            <dt>Lender</dt>
            <dd><Hash v={lenderAddress} href={explorer.address(lenderAddress)} /></dd>
          </>
        )}
        {loan.release?.txHash && (
          <>
            <dt>Release</dt>
            <dd><Hash v={loan.release.txHash} href={explorer.tx(loan.release.txHash)} /></dd>
          </>
        )}
      </dl>
    </section>
  );
}

function statusPill(l: Loan) {
  if (l.status === "approved") return l.rank > 1 || l.earlierCharges ? <span className="pill warn">Approved · 2nd charge</span> : <span className="pill ok">Approved</span>;
  if (l.status === "offer") return <span className="pill warn">Offer · sign to accept</span>;
  if (l.status === "ready") return <span className="pill info"><span className="spin" aria-hidden /> Lender registering</span>;
  if (l.status === "blocked" && l.decision?.outcome === "offered") return <span className="pill warn">Blocked · 2nd charge offered</span>;
  if (l.status === "blocked" && l.decision) return <span className="pill bad">Blocked · declined</span>;
  if (l.status === "blocked") return <span className="pill bad"><span className="spin" aria-hidden /> Blocked · checking equity</span>;
  if (l.status === "declined") return <span className="pill bad">Declined</span>;
  if (l.status === "released") return <span className="pill info">Repaid</span>;
  if (l.status === "failed") return <span className="pill warn">Didn't go through</span>;
  return <span className="pill info"><span className="spin" aria-hidden /> Checking</span>;
}

function LoanCard({
  loan,
  onChange,
  latest,
  lenderAddress,
}: {
  loan: Loan;
  onChange: (l: Loan) => void;
  latest: boolean;
  lenderAddress: (id: string) => Address | undefined;
}) {
  const lender = lenderById(loan.lender);
  const holder = lenderById(loan.holder);
  const prior = lenderById(loan.priorLoan?.lender);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async (fn: () => Promise<Loan>) => {
    setBusy(true);
    setErr("");
    try {
      onChange(await fn());
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(false);
    }
  };
  const act = (action: "claim" | "repay") => run(() => loanAction(loan.id, action));
  const accept = () => {
    const address = lenderAddress(loan.lender);
    if (!address) return setErr("The lender isn't connected right now.");
    run(() => acceptOffer(loan, address));
  };
  const answer = loan.verify?.answer;

  return (
    <article className={`loan-card glass${latest ? " is-latest" : ""}${loan.status === "offer" ? " is-action" : ""}`} aria-live={latest ? "polite" : undefined}>
      <header className="loan-head">
        <div>
          <b>{gbp(loan.amount)}</b> <span className="muted">from {lender?.name ?? loan.lender}</span>
        </div>
        {statusPill(loan)}
      </header>
      <p className="loan-what">
        {loan.company} · {loan.property}
      </p>

      {(loan.status === "sending" || loan.status === "pending") && (
        <p className="loan-msg">
          {loan.rank > 1
            ? `${lender?.short} is registering your second charge on ${networkLabel}…`
            : `${lender?.short} passed the value check. Now SoleClaim checks whether this exact charge is already pledged, on ${networkLabel}…`}
        </p>
      )}

      {loan.status === "declined" && (
        <div className="loan-msg tone-bad">
          {loan.decision ? (
            <>
              <p><b>Declined: not enough equity left.</b> {loan.reason}</p>
              <p className="muted">The property already carries other loans, so {lender?.short} only lends what's left of the value. Nothing went on-chain.</p>
            </>
          ) : (
            <>
              <p><b>Declined by {lender?.short}'s own credit check.</b> {loan.reason}</p>
              <p className="muted">SoleClaim wasn't involved: it never sees values. Checking value is the lender's job.</p>
            </>
          )}
        </div>
      )}

      {loan.status === "offer" && (
        <div className="loan-msg tone-warn">
          <p>
            <b>Approved as a second charge: {gbp(loan.amount)} from {lender?.short}</b>, ranking behind {prior?.short ?? "the first lender"}.
          </p>
          {loan.priorLoan && (
            <p className="muted">
              {prior?.short}'s system confirmed its loan of {gbp(loan.priorLoan.amount)} on a {gbp(loan.priorLoan.valuation)} valuation, and your loan fits in
              the equity left. Sign to accept: {lender?.short}'s system then uploads the charge to {networkLabel} straight away.
            </p>
          )}
          <button className="btn btn-primary" data-guide="accept" disabled={busy} onClick={accept}>
            Sign and accept
          </button>
          <p className="muted small">Your signature lets {lender?.short} register this one charge. Only your phone can give it.</p>
        </div>
      )}

      {loan.status === "ready" && (
        <p className="loan-msg">You signed. {lender?.short} now registers ("uploads") the second charge on {networkLabel}. Only the lender can do that.</p>
      )}

      {loan.status === "approved" && (
        <div className={`loan-msg ${loan.rank > 1 || loan.earlierCharges ? "tone-warn" : "tone-ok"}`}>
          {loan.rank > 1 ? (
            <p>
              <b>Approved as a second charge.</b> It ranks behind {prior?.short ?? "the first lender"}'s loan, and fitted in the equity left, so the
              lenders' systems approved it automatically.
            </p>
          ) : loan.earlierCharges ? (
            <p>
              <b>Approved as a new charge.</b> There {loan.earlierCharges === 1 ? "is already 1 other charge" : `are already ${loan.earlierCharges} other charges`} on
              this title, registered on a different date, so this isn't a double pledge. {lender?.short} gets a warning to agree priority with the first lender.
            </p>
          ) : (
            <p><b>Approved.</b> The charge is now sealed to {lender?.short}. Nobody else can register it until it's released.</p>
          )}
        </div>
      )}

      {loan.status === "blocked" && (
        <div className="loan-msg tone-bad">
          <p>
            <b>Blocked: this charge is already pledged to {holder?.name ?? "another lender"}.</b> Same title, same charge date, so the same fingerprint.
            The attempt is now on the public record.
          </p>
          {!loan.decision && (
            <p className="muted">
              <span className="spin" aria-hidden /> {lender?.short}'s system is asking {holder?.short ?? "the first lender"}'s system for its loan figures, to see
              how much equity is left…
            </p>
          )}
          {answer && (
            <p>
              {holder?.short}'s system confirmed (signed): its loan of {gbp(answer.loanAmount)} is {answer.share >= 1 ? "equal to" : `${pct(answer.share)} of`} its{" "}
              {gbp(answer.valuation)} valuation.
            </p>
          )}
          {loan.decision?.basis !== undefined && (
            <p className="equity-sum mono">
              {gbp(loan.decision.basis)} value − {gbp(loan.decision.outstanding ?? 0)} already lent = <b>{gbp(loan.decision.available ?? 0)} free</b> · you asked{" "}
              {gbp(loan.amount)}
            </p>
          )}
          {loan.decision?.outcome === "offered" && <p className="tone-ok-text">It fits, so {lender?.short} approved it as a second charge: see its own card above.</p>}
          {loan.decision?.outcome === "declined" && <p><b>Declined automatically.</b> {loan.decision.reason}</p>}
        </div>
      )}

      {loan.status === "failed" && <p className="loan-msg tone-warn">{loan.reason ?? "Something went wrong."}</p>}

      {loan.status === "released" && (
        <p className="loan-msg tone-ok">
          <b>Repaid and released.</b> {lender?.short} released the pledge on-chain, so the property can be used for a new loan.
        </p>
      )}

      {loan.status === "approved" && (
        <div className="loan-actions">
          {loan.claimedAt ? (
            <p className="claimed">
              {gbp(loan.amount)} paid to your demo wallet · <span className="mono">{loan.claimRef}</span>
            </p>
          ) : (
            <button className="btn btn-primary" disabled={busy} onClick={() => act("claim")}>
              Claim {gbp(loan.amount)} (demo money)
            </button>
          )}
          {loan.release?.status !== "pending" && (
            <button className="btn btn-ghost" disabled={busy} onClick={() => act("repay")}>
              Repay and release
            </button>
          )}
          {loan.release?.status === "pending" && <span className="muted small"><span className="spin" aria-hidden /> Releasing on {networkLabel}…</span>}
          {loan.release?.status === "failed" && <span className="small tone-warn-text">Release failed: {loan.release.reason}</span>}
        </div>
      )}

      {err && <p className="loan-err" role="alert">{err}</p>}

      {loan.txHash &&
        (latest ? (
          <ChainReceipt loan={loan} lenderAddress={lenderAddress(loan.lender)} />
        ) : (
          <details className="rc-fold">
            <summary>On the blockchain: fingerprint, transaction, Etherscan</summary>
            <ChainReceipt loan={loan} lenderAddress={lenderAddress(loan.lender)} />
          </details>
        ))}

      <footer className="loan-foot mono">
        <span>{loan.title}{loan.rank > 1 ? ` · charge ${loan.rank}` : ""}</span>
        <span>{loan.chargeDate}</span>
        <span>Value {gbp(loan.value)}</span>
        <span>LTV {pct(loan.ltv)}</span>
      </footer>
    </article>
  );
}

export default function Borrow() {
  const [status, setStatus] = useState<RelayerStatus | null>(null);
  const [statusErr, setStatusErr] = useState("");
  const [form, setForm] = useState<Form>(() => ({ ...suggestApplication(), lender: LENDERS[0].id }));
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState("");
  const [loans, setLoans] = useState<Loan[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const me = useMemo(() => borrowerAccount().address, []);
  const [prefill, setPrefill] = useState<Prefill>(null);
  // The guided demo starts whenever someone arrives on this page (a first visit, a refresh, the QR code
  // or a ?guide=1 link), even if they skipped it before; Skip ends it. A refresh part-way through keeps
  // their place. Clicking through to Borrow from another page keeps whatever they chose last.
  const [params, setParams] = useSearchParams();
  const [fresh] = useState(() => {
    const f = params.get("guide") === "1" || guideState() === "" || (landedOn("/borrow") && guideState() !== "on");
    // Reset the guide's progress now, before it first reads it (the list of earlier applications follows below).
    if (f) startGuide([]);
    return f;
  });
  const [guideOn, setGuideOn] = useState(() => fresh || guideState() === "on");
  const [skip, setSkip] = useState<string[]>(() => (fresh ? [] : guideSkip()));

  useEffect(() => {
    document.title = "Borrow · SoleClaim demo";
    claimLanding();
    getStatus()
      .then(setStatus)
      .catch(() => setStatusErr("The demo lenders couldn't be reached."));
    fetchMyLoans()
      .then((ls) => {
        setLoans(ls);
        // A guide started on this visit begins at step 1, whatever this phone did before.
        if (fresh) {
          startGuide(ls.map((l) => l.id));
          setSkip(ls.map((l) => l.id));
        }
      })
      .catch(() => fresh && startGuide([]));
    if (params.get("guide")) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep open applications up to date (the lenders' answers, the chain, the team's decisions).
  const open = loans.some(
    (l) =>
      l.status === "pending" ||
      l.status === "sending" ||
      l.status === "ready" ||
      l.release?.status === "pending" ||
      // A blocked application gets its automatic equity decision on the next check.
      (l.status === "blocked" && !l.decision),
  );
  useEffect(() => {
    if (!open) return;
    const refresh = () => !document.hidden && fetchMyLoans().then(setLoans).catch(() => undefined);
    const t = setInterval(refresh, 2500);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [open]);

  const lenderAddress = useCallback(
    (id: string) => status?.lenders?.find((l) => l.id === id && l.approved)?.address as Address | undefined,
    [status],
  );
  const lender = lenderById(form.lender) as LenderInfo;
  const ltv = form.value > 0 ? form.amount / form.value : 0;
  const overLimit = ltv > lender.maxLtv + 1e-9;
  const busy = stage !== "idle";
  const ready = Boolean(contractAddress && status?.configured && lenderAddress(form.lender));
  const waiting = loans.some((l) => l.status === "pending" || l.status === "sending" || l.status === "ready");

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const upsert = (l: Loan) => setLoans((ls) => [l, ...ls.filter((x) => x.id !== l.id)].sort((a, b) => b.createdAt - a.createdAt));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const address = lenderAddress(form.lender);
    if (!address) return;
    setError("");
    setPrefill(null);
    try {
      setStage("sign");
      await new Promise((r) => setTimeout(r, 250));
      setStage("send");
      const loan = await applyForLoan({ ...form, lenderAddress: address });
      setStage("chain");
      upsert(loan);
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setError(message(err));
    } finally {
      setStage("idle");
    }
  }

  // "Try this next" builds on your last sealed loan (or, failing that, the last one that reached the chain).
  const last =
    loans.find((l) => l.status === "approved") ?? loans.find((l) => l.status !== "declined" && l.status !== "failed" && l.status !== "blocked");
  const other = last && LENDERS.find((l) => l.id !== last.lender);
  const tryFraud = () => {
    if (!last || !other) return;
    setForm({ ...form, company: last.company, property: last.property, title: last.title, chargeDate: last.chargeDate, value: last.value, amount: Math.min(last.amount, Math.floor(last.value * other.maxLtv / 5000) * 5000), lender: other.id });
    setPrefill("fraud");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // Equity left on that property: its value minus everything still sealed on the title.
  const lentOnTitle = last ? loans.filter((l) => l.title === last.title && l.status === "approved").reduce((s, l) => s + l.amount, 0) : 0;
  const free = last ? Math.max(0, last.value - lentOnTitle) : 0;
  const equityAmount = other && last ? Math.max(1000, Math.floor(Math.min(free / 2, last.value * other.maxLtv - lentOnTitle) / 5000) * 5000) : 0;
  const trySecond = () => {
    if (!last || !other) return;
    setForm({ ...form, company: last.company, property: last.property, title: last.title, chargeDate: last.chargeDate, value: last.value, amount: equityAmount, lender: other.id });
    setPrefill("second");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // The guide's "Lower my loan": 90% of the lender's limit, in round thousands.
  const fixLtv = () => set("amount", Math.max(1000, Math.floor((form.value * lender.maxLtv * 0.9) / 5000) * 5000));
  const newProperty = () => {
    setPrefill(null);
    setForm({ ...suggestApplication(), lender: form.lender });
  };
  const guideLoans = loans.filter((l) => !skip.includes(l.id));
  const restartGuide = () => {
    startGuide(loans.map((l) => l.id));
    setSkip(loans.map((l) => l.id));
    setPrefill(null);
    setGuideOn(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const wallet = loans.filter((l) => l.claimedAt && l.status !== "released").reduce((s, l) => s + l.amount, 0);

  const banner = !contractAddress
    ? { tone: "warn", text: "The contract isn't connected on this site yet." }
    : statusErr
      ? { tone: "warn", text: statusErr }
      : !status
        ? { tone: "info", text: "Connecting to the lenders…" }
        : !status.configured
          ? { tone: "warn", text: "The demo lenders aren't connected yet." }
          : null;

  return (
    <>
      <section className="section band-dark borrow-intro">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Interactive demo · demo money · {networkLabel}</span>
            <h1 className="h2">Borrow against a property</h1>
            <p className="lede">
              Make up a company and a property, ask one of our verified lenders for a loan, and see what SoleClaim does. Then try to
              pledge the same property twice.
            </p>
          </div>
          {!guideOn && (
            <button className="btn btn-ghost btn-sm guide-restart" onClick={restartGuide}>
              <span className="guide-pill-dot" aria-hidden /> Guided demo (1 min)
            </button>
          )}
          {banner && <p className={`demo-banner tone-${banner.tone}`} role="status">{banner.text}</p>}
        </div>
      </section>

      <section className="band-dark borrow-body">
        <div className="container borrow-grid">
          <form className="glass bf" onSubmit={submit}>
            <fieldset className="bf-lenders" disabled={busy}>
              <legend>1 · Choose a verified lender</legend>
              <div className="bf-lender-list">
                {LENDERS.map((l) => {
                  const connected = Boolean(lenderAddress(l.id));
                  return (
                    <label key={l.id} className={`bf-lender${form.lender === l.id ? " is-on" : ""}${status && !connected ? " is-off" : ""}`}>
                      <input type="radio" name="lender" value={l.id} checked={form.lender === l.id} onChange={() => set("lender", l.id)} />
                      <span className="bf-lender-name">{l.name}</span>
                      <span className="bf-lender-terms">Up to {pct(l.maxLtv)} LTV · {l.ratePct}% a year</span>
                      <span className="bf-lender-blurb">{status && !connected ? "Not connected right now." : l.blurb}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset disabled={busy}>
              <legend>2 · Your (fictional) company and property</legend>
              <div className="bf-grid">
                <label className="bf-field">
                  <span>Company name</span>
                  <input value={form.company} maxLength={60} required onChange={(e) => set("company", e.target.value)} />
                </label>
                <label className="bf-field">
                  <span>Property address</span>
                  <input value={form.property} maxLength={90} required onChange={(e) => set("property", e.target.value)} />
                </label>
                <label className="bf-field">
                  <span>Land Registry title number</span>
                  <input className="mono" value={form.title} maxLength={12} required pattern="[A-Za-z]{1,3}\s?[0-9]{1,7}" title="Like TGL 482193" onChange={(e) => set("title", e.target.value.toUpperCase())} />
                </label>
                <label className="bf-field">
                  <span>Charge date</span>
                  <input className="mono" type="date" value={form.chargeDate} required onChange={(e) => set("chargeDate", e.target.value)} />
                </label>
              </div>
            </fieldset>

            <fieldset disabled={busy}>
              <legend>3 · Value and loan</legend>
              <div className="bf-grid">
                <label className="bf-field">
                  <span>Property value (£)</span>
                  <input className="mono" type="number" inputMode="numeric" min={10000} max={500000000} step={1000} value={form.value || ""} required onChange={(e) => set("value", Number(e.target.value))} />
                </label>
                <label className="bf-field">
                  <span>Loan amount (£)</span>
                  <input className="mono" type="number" inputMode="numeric" min={1000} step={1000} value={form.amount || ""} required onChange={(e) => set("amount", Number(e.target.value))} />
                </label>
              </div>
              <div className={`ltv${overLimit ? " is-over" : ""}`}>
                <div className="ltv-bar" aria-hidden>
                  <span style={{ width: `${Math.min(100, ltv * 100)}%` }} />
                  <i style={{ left: `${lender.maxLtv * 100}%` }} />
                </div>
                <p>
                  Loan-to-value <b className="num">{pct(ltv)}</b> · {lender.short}'s limit {pct(lender.maxLtv)}
                  {overLimit ? ". Over the limit: the lender will say no." : "."}
                </p>
              </div>
              <p className="bf-note">
                The value stays with the lender, which checks it. SoleClaim only receives a fingerprint of the title number and charge date, so it
                can't see your figures, and doesn't need to.
              </p>
            </fieldset>

            <div className="bf-submit">
              <button className="btn btn-primary" data-guide="apply" type="submit" disabled={!ready || busy || waiting}>
                {busy ? "Sending…" : `Apply for ${gbp(form.amount || 0)} from ${lender.short}`}
              </button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={newProperty}>
                New property
              </button>
            </div>
            {waiting && !busy && <p className="bf-note">Your last application is still being checked. Its answer appears on the right.</p>}
            {busy && (
              <ol className="bf-stages" aria-live="polite">
                <li className={stage === "sign" ? "is-now" : "is-done"}>You sign consent, in this browser</li>
                <li className={stage === "send" ? "is-now" : stage === "chain" ? "is-done" : ""}>{lender.short} checks the value, then registers the charge</li>
                <li className={stage === "chain" ? "is-now" : ""}>SoleClaim's contract answers on {networkLabel}</li>
              </ol>
            )}
            {error && <p className="loan-err" role="alert">{error}</p>}
          </form>

          <aside className="borrow-side" ref={resultsRef}>
            <div className="wallet glass">
              <div className="wallet-row">
                <div>
                  <span className="eyebrow">Your borrower ID</span>
                  <b className="mono bid">{borrowerId(me)}</b>
                </div>
                <div>
                  <span className="eyebrow">Demo wallet</span>
                  <b className="num">{gbp(wallet)}</b>
                </div>
              </div>
              <span className="muted small">
                Your key was made on this phone and never leaves it. Every pledge needs its signature, and each property you use is registered
                to you, so nobody else can pledge it on your behalf. Not real money.
              </span>
            </div>

            {loans.length === 0 ? (
              <div className="glass loan-empty">
                <p><b>Your applications appear here.</b></p>
                <p className="muted">Apply on the left. The lenders see your application on their dashboard at the same moment.</p>
              </div>
            ) : (
              <div className="loan-list">
                {loans.map((l, i) => (
                  <LoanCard key={l.id} loan={l} latest={i === 0} onChange={upsert} lenderAddress={lenderAddress} />
                ))}
              </div>
            )}

            {last && other && (
              <div className="glass try-next">
                <span className="eyebrow">Try this next</span>
                <button className="try" data-guide="fraud" onClick={tryFraud}>
                  <b>Be the fraudster</b>
                  <span>Pledge {last.title} again to {other.short} for a big loan, as if the first loan didn't exist. Only {gbp(free)} of equity is left.</span>
                </button>
                {free >= 2000 && (
                  <button className="try" data-guide="second" onClick={trySecond}>
                    <b>Borrow against the equity left</b>
                    <span>Ask {other.short} for {gbp(equityAmount)} on the same property. It fits, so it's approved as a second charge.</span>
                  </button>
                )}
              </div>
            )}
            <p className="muted small">
              How does this work? <Link to="/how-it-works">How it works</Link> · <Link to="/trust">Trust &amp; security</Link>
            </p>
          </aside>
        </div>
      </section>

      {guideOn && (
        <Guide
          loans={guideLoans}
          busy={busy}
          prefill={prefill}
          lender={lender}
          canSecond={free >= 2000}
          onFraud={tryFraud}
          onSecond={trySecond}
          onFixLtv={fixLtv}
          onNew={newProperty}
          onClose={(why) => {
            setGuideState(why);
            setGuideOn(false);
          }}
        />
      )}
    </>
  );
}
