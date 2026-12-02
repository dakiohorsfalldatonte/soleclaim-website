import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { LENDERS, lenderById, type LenderInfo } from "../content/lenders";
import { VERIFY_TIMEOUT_MS, borrowerId, type Loan } from "../content/loan-types";
import { explorer, networkLabel, shortHex } from "../lib/chain";
import { getStatus, type RelayerStatus } from "../lib/demo";
import "../styles/demo.css";
import "../styles/borrow.css";
import "../styles/dashboard.css";

const TOKEN = "soleclaim.teamKey";
const VIEW = "soleclaim.dashView";
const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const ago = (t: number, now: number) => {
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
};
const store = {
  get: (s: Storage, k: string) => {
    try {
      return s.getItem(k) ?? "";
    } catch {
      return "";
    }
  },
  set: (s: Storage, k: string, v: string) => {
    try {
      if (v) s.setItem(k, v);
      else s.removeItem(k);
    } catch {
      /* the dashboard still works for this tab */
    }
  },
};
const readToken = () => store.get(sessionStorage, TOKEN);
const writeToken = (v: string) => store.set(sessionStorage, TOKEN, v);
/** Room left under a lender's limit, on its own valuation, once the first lender's loan is counted. */
const roomFor = (l: LenderInfo, value: number, prior: number) => Math.max(0, Math.floor((l.maxLtv * value - prior) / 1000) * 1000);

async function team<T>(key: string, body?: unknown): Promise<T> {
  const r = await fetch("/api/team", {
    method: body ? "POST" : "GET",
    headers: { "x-team-key": key, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error ?? `The server answered ${r.status}.`), { status: r.status });
  return data as T;
}

// ---------- notifications, derived from the applications ----------
type Tone = "ok" | "bad" | "warn" | "info";
type Step = "ask" | "answer" | "decide" | "register" | null;
type Note = {
  key: string;
  loan: Loan;
  lender: string;
  at: number;
  tone: Tone;
  kind: string;
  title: string;
  detail?: string;
  role: "applicant" | "holder";
  /** What this lender has to do next, if anything. */
  step: Step;
};

function notesFor(loan: Loan, all: Loan[]): Note[] {
  const lender = lenderById(loan.lender);
  const holder = lenderById(loan.holder);
  const prior = lenderById(loan.priorLoan?.lender);
  const out: Note[] = [];
  const base = { loan, at: loan.updatedAt, role: "applicant" as const, lender: loan.lender, key: `${loan.id}:a`, step: null as Step };
  const who = `${loan.company} · ${gbp(loan.amount)} on ${gbp(loan.value)} (LTV ${pct(loan.ltv)})`;
  const v = loan.verify;

  switch (loan.status) {
    case "sending":
    case "pending":
      out.push({
        ...base,
        tone: "info",
        kind: loan.rank > 1 ? "Registering 2nd charge" : "New application",
        title: who,
        detail: loan.rank > 1 ? "Uploading the borrower-signed charge…" : "Value check passed. Asking SoleClaim…",
      });
      break;
    case "declined":
      out.push({ ...base, tone: "warn", kind: "Declined · credit policy", title: who, detail: `Over ${lender?.short}'s ${pct(lender?.maxLtv ?? 0)} limit. No SoleClaim check needed.` });
      break;
    case "offer":
      out.push({ ...base, tone: "info", kind: "2nd-charge offer sent", title: who, detail: "Waiting for the borrower to sign on their phone." });
      break;
    case "ready":
      out.push({ ...base, tone: "warn", kind: "Borrower signed · upload now", title: who, detail: `Register charge ${loan.rank} on ${loan.title}, behind ${prior?.short ?? "the first lender"}.`, step: "register" });
      break;
    case "approved":
      out.push(
        loan.rank > 1
          ? { ...base, tone: "warn", kind: "Sealed · 2nd charge", title: who, detail: `Ranks behind ${prior?.short}'s ${gbp(loan.priorLoan?.amount ?? 0)}, with its signed agreement.` }
          : loan.earlierCharges
            ? { ...base, tone: "warn", kind: "Sealed · 2nd charge on title", title: who, detail: `${loan.earlierCharges} earlier charge(s) on ${loan.title}. Agree priority with the first lender.` }
            : { ...base, tone: "ok", kind: "Sealed · safe to lend", title: who, detail: `Charge ${loan.title} is now pledged to ${lender?.short}.` },
      );
      if (loan.rank > 1 && prior)
        out.push({ ...base, key: `${loan.id}:p`, lender: prior.id, role: "holder", tone: "info", kind: "2nd charge behind yours", title: `${lender?.short} registered charge ${loan.rank} on ${loan.title}`, detail: `${loan.company} · ${gbp(loan.amount)}. Yours still ranks first.` });
      break;
    case "blocked": {
      const step: Step = !v && !loan.decision ? "ask" : v?.status === "approved" && !loan.decision ? "decide" : null;
      const kind =
        loan.decision?.outcome === "offered"
          ? "Blocked · 2nd charge offered"
          : loan.decision?.outcome === "declined" || v?.status === "declined"
            ? "Blocked · declined"
            : v?.status === "requested"
              ? `Blocked · asked ${holder?.short}`
              : v?.status === "approved"
                ? `${holder?.short} answered · decide`
                : "Blocked · don't lend";
      out.push({
        ...base,
        tone: step ? "warn" : loan.decision?.outcome === "offered" ? "info" : "bad",
        kind,
        title: who,
        detail: `${loan.title} is already pledged to ${holder?.name ?? "another lender"}.`,
        step,
      });
      if (holder)
        out.push({
          ...base,
          key: `${loan.id}:h`,
          lender: holder.id,
          role: "holder",
          tone: v?.status === "requested" ? "warn" : v?.status === "approved" ? "info" : "bad",
          kind: v?.status === "requested" ? `Question from ${lender?.short} · answer` : v?.status === "approved" ? "You answered · signed" : "Watch alert",
          title: `${loan.company} (${borrowerId(loan.borrower)}) offered your charge ${loan.title} to ${lender?.short}`,
          detail: v ? undefined : `The borrower signed it. The attempt is on the public record. ${lender?.short} may ask you about your loan.`,
          step: v?.status === "requested" ? "answer" : null,
        });
      break;
    }
    case "released":
      out.push({ ...base, tone: "info", kind: "Repaid · released", title: who, detail: `${loan.title} is free to pledge again.` });
      break;
    case "failed":
      out.push({ ...base, tone: "warn", kind: "Didn't go through", title: who, detail: loan.reason });
      break;
  }
  void all;
  return out;
}

/** The holding lender's own loan on this charge, to pre-fill its answer. */
const ownLoan = (loan: Loan, all: Loan[]) =>
  all.find((l) => l.lender === loan.holder && l.fingerprint === loan.fingerprint && (l.status === "approved" || l.status === "released"));

function HolderAnswer({ loan, all, busy, onAct, now }: { loan: Loan; all: Loan[]; busy: boolean; onAct: (a: string, x?: object) => void; now: number }) {
  const own = ownLoan(loan, all);
  const asking = lenderById(loan.lender);
  const [amount, setAmount] = useState(own?.amount ?? 0);
  const [valuation, setValuation] = useState(own?.value ?? 0);
  const share = valuation > 0 ? amount / valuation : 0;
  const left = Math.ceil((loan.verify!.requestedAt + VERIFY_TIMEOUT_MS - now) / 1000);
  return (
    <div className="note-verify">
      <p className="note-q">
        <b>{asking?.short} asks:</b> do you have a loan on {loan.title} with borrower {borrowerId(loan.borrower)}? Is it equal to the property value or
        less, and if less, by how much?
      </p>
      {loan.verify?.note && <blockquote>“{loan.verify.note}”</blockquote>}
      <div className="note-form">
        <label className="bf-field">
          <span>Your loan (£)</span>
          <input className="mono" type="number" min={1000} step={1000} value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} />
        </label>
        <label className="bf-field">
          <span>Your valuation (£)</span>
          <input className="mono" type="number" min={10000} step={1000} value={valuation || ""} onChange={(e) => setValuation(Number(e.target.value))} />
        </label>
      </div>
      <p className="note-detail">
        {own ? "Pre-filled from your own loan record. " : "No loan on this charge in your records. "}
        {valuation > 0 && amount > 0 &&
          (amount >= valuation ? (
            <b className="bad-text">Your loan equals the value: no equity left.</b>
          ) : (
            <b>
              Your loan is {pct(share)} of the value, {pct(1 - share)} ({gbp(valuation - amount)}) below it.
            </b>
          ))}
      </p>
      <div className="note-actions">
        <button className="btn btn-primary btn-sm" disabled={busy || !(amount > 0 && valuation >= amount)} onClick={() => onAct("answer", { decision: "approve", loanAmount: amount, valuation })}>
          Confirm and sign
        </button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("answer", { decision: "decline" })}>
          Decline
        </button>
        <span className="note-detail">Counts as no in {Math.max(0, left)}s</span>
      </div>
    </div>
  );
}

function OfferForm({ loan, busy, onAct }: { loan: Loan; busy: boolean; onAct: (a: string, x?: object) => void }) {
  const asking = lenderById(loan.lender)!;
  const holder = lenderById(loan.holder);
  const a = loan.verify!.answer!;
  const room = roomFor(asking, loan.value, a.loanAmount);
  const [amount, setAmount] = useState(Math.min(loan.amount, room));
  return (
    <div className="note-verify">
      <p className="note-q">
        <b>{holder?.short} confirmed and signed:</b> loan of {gbp(a.loanAmount)}, {a.share >= 1 ? "equal to" : `${pct(a.share)} of`} its {gbp(a.valuation)}{" "}
        valuation.
      </p>
      <p className="note-detail">
        On your valuation of {gbp(loan.value)}, both loans together may reach {pct(asking.maxLtv)} ({gbp(asking.maxLtv * loan.value)}).{" "}
        {room > 0 ? <b>Room for a second charge: {gbp(room)}.</b> : <b className="bad-text">No room left under your limit.</b>}
      </p>
      {loan.verify?.signature && <p className="note-detail mono">Signed {shortHex(loan.verify.signature, 8, 6)}</p>}
      <div className="note-actions">
        {room > 0 && (
          <>
            <label className="bf-field inline">
              <span>Offer (£)</span>
              <input className="mono" type="number" min={1000} max={room} step={1000} value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} />
            </label>
            <button className="btn btn-primary btn-sm" disabled={busy || !(amount >= 1000 && amount <= room)} onClick={() => onAct("offer", { amount })}>
              Offer 2nd charge
            </button>
          </>
        )}
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("decline")}>
          Decline
        </button>
      </div>
    </div>
  );
}

function NoteCard(props: { note: Note; all: Loan[]; now: number; fresh: boolean; onAct: (action: string, extra?: object) => void; busy: boolean }) {
  const { note, all, now, fresh, onAct, busy } = props;
  const { loan } = note;
  const tx = loan.release?.txHash ?? loan.txHash;
  const txUrl = tx ? explorer.tx(tx) : undefined;
  const holder = lenderById(loan.holder);
  const asking = lenderById(loan.lender);
  const v = loan.verify;
  return (
    <li className={`note tone-${note.tone}${fresh ? " is-fresh" : ""}${loan.hidden ? " is-hidden" : ""}${note.step ? " is-step" : ""}`}>
      <div className="note-top">
        <span className="note-kind">{note.kind}</span>
        <span className="note-time">{ago(note.at, now)}</span>
      </div>
      <p className="note-title">{note.title}</p>
      {note.detail && <p className="note-detail">{note.detail}</p>}
      {loan.claimedAt && note.role === "applicant" && loan.status !== "released" && (
        <p className="note-detail ok-text">Borrower claimed {gbp(loan.amount)} (demo money) · {loan.claimRef}</p>
      )}

      {/* The asking lender: ask the holder (only lenders can) */}
      {note.step === "ask" && holder && (
        <div className="note-actions">
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAct("ask")}>
            Ask {holder.short} to confirm its loan
          </button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("decline")}>
            Decline
          </button>
        </div>
      )}
      {note.role === "applicant" && v?.status === "requested" && (
        <p className="note-detail">
          <span className="spin" aria-hidden /> Waiting for {holder?.short}'s signed answer ({Math.max(0, Math.ceil((v.requestedAt + VERIFY_TIMEOUT_MS - now) / 1000))}s left).
        </p>
      )}
      {note.step === "decide" && <OfferForm loan={loan} busy={busy} onAct={onAct} />}
      {note.role === "applicant" && v?.status === "declined" && (
        <p className="note-detail bad-text">{v.by === "auto" ? `${holder?.short} didn't answer in time: no.` : `${holder?.short} declined.`} Don't lend.</p>
      )}
      {note.role === "applicant" && loan.decision?.outcome === "offered" && (
        <p className="note-detail">Second-charge offer sent to the borrower. It appears as its own card.</p>
      )}

      {/* The holding lender: answer with its own figures, signed */}
      {note.step === "answer" && <HolderAnswer loan={loan} all={all} busy={busy} onAct={onAct} now={now} />}
      {note.role === "holder" && v && v.status !== "requested" && (
        <p className={`note-detail ${v.status === "approved" ? "" : "bad-text"}`}>
          {v.status === "approved" && v.answer
            ? `You told ${asking?.short}: loan ${gbp(v.answer.loanAmount)}, ${pct(v.answer.share)} of ${gbp(v.answer.valuation)} · signed ${shortHex(v.signature ?? "", 6, 4)}`
            : v.by === "auto"
              ? "You didn't answer in time, so the answer was no."
              : "You declined."}
        </p>
      )}

      {note.step === "register" && (
        <div className="note-actions">
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAct("register")}>
            Register on-chain
          </button>
        </div>
      )}

      <div className="note-foot">
        <span className="mono">
          {borrowerId(loan.borrower)} · {loan.title}
          {loan.rank > 1 ? ` #${loan.rank}` : ""}
        </span>
        {txUrl ? (
          <a className="mono" href={txUrl} target="_blank" rel="noreferrer">tx ↗</a>
        ) : (
          tx && <span className="mono">{shortHex(tx, 6, 4)}</span>
        )}
        {note.role === "applicant" && loan.status === "approved" && loan.release?.status !== "pending" && (
          <button className="link-btn" disabled={busy} onClick={() => onAct("release")}>Mark repaid</button>
        )}
        {loan.release?.status === "pending" && <span>Releasing…</span>}
        <button className="link-btn" disabled={busy} onClick={() => onAct("hide", { hidden: !loan.hidden })}>
          {loan.hidden ? "Show" : "Hide"}
        </button>
      </div>
    </li>
  );
}

function Qr({ url }: { url: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0B1220", light: "#FFFFFF" } })
      .then(setSvg)
      .catch(() => setSvg(""));
  }, [url]);
  return <div className="qr" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Login({ onIn }: { onIn: (key: string) => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="section band-dark">
      <div className="container">
        <form
          className="glass dash-login"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr("");
            try {
              await team(pw, { action: "login" });
              writeToken(pw);
              onIn(pw);
            } catch (x) {
              setErr((x as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <span className="eyebrow">Team only</span>
          <h1 className="h3">Lender dashboard</h1>
          <p className="muted">Run Northgate and Elm Street from one screen as the room borrows. Enter the team password.</p>
          <label className="bf-field">
            <span>Team password</span>
            <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
          </label>
          <button className="btn btn-primary" disabled={busy || !pw}>{busy ? "Checking…" : "Open dashboard"}</button>
          {err && <p className="loan-err" role="alert">{err}</p>}
        </form>
      </div>
    </section>
  );
}

type Feed = { loans: Loan[]; total: number; storage: string; at: number };

export default function Dashboard() {
  const [key, setKey] = useState(readToken);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [chain, setChain] = useState<RelayerStatus | null>(null);
  const [view, setViewState] = useState(() => {
    const v = store.get(localStorage, VIEW);
    return LENDERS.some((l) => l.id === v) ? v : "all";
  });
  const seen = useRef(new Map<string, number>());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);
  const borrowUrl = `${window.location.origin}/borrow`;

  const setView = (v: string) => {
    setViewState(v);
    store.set(localStorage, VIEW, v);
  };

  useEffect(() => {
    document.title = "Lender dashboard · SoleClaim";
  }, []);

  // Keys 0-9 switch lenders (0 = both), unless you're typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "0") setView("all");
      const l = LENDERS[Number(e.key) - 1];
      if (l) setView(l.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const load = useCallback(async () => {
    if (!key) return;
    try {
      const f = await team<Feed>(key);
      setFeed(f);
      setErr("");
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        writeToken("");
        setKey("");
      }
      setErr((e as Error).message);
    }
  }, [key]);

  useEffect(() => {
    if (!key) return;
    load();
    // Poll only while the dashboard is on screen (saves the free database's monthly command allowance).
    const t = setInterval(() => !document.hidden && load(), 2500);
    const c = setInterval(() => setNow(Date.now()), 1000);
    const onShow = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(t);
      clearInterval(c);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [key, load]);

  useEffect(() => {
    if (!key) return;
    const get = () => getStatus().then(setChain).catch(() => undefined);
    get();
    const t = setInterval(get, 60_000);
    return () => clearInterval(t);
  }, [key]);

  const loans = useMemo(() => feed?.loans ?? [], [feed]);
  const notes = useMemo(() => loans.flatMap((l) => notesFor(l, loans)), [loans]);

  // Flash a card when it is new or has changed since the last poll.
  useEffect(() => {
    const changed = new Set<string>();
    const first = seen.current.size === 0;
    for (const n of notes) {
      const prev = seen.current.get(n.key);
      if (!first && prev !== n.at) changed.add(n.key);
      seen.current.set(n.key, n.at);
    }
    if (changed.size) {
      setFresh(changed);
      const t = setTimeout(() => setFresh(new Set()), 4000);
      return () => clearTimeout(t);
    }
  }, [notes]);

  const act = async (loan: Loan, action: string, extra: object = {}) => {
    setBusyId(loan.id);
    try {
      await team(key, { action, id: loan.id, ...extra });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusyId("");
    }
  };

  if (!key) return <Login onIn={setKey} />;

  const visible = loans.filter((l) => !l.hidden);
  const todo = (id: string) => notes.filter((n) => n.lender === id && n.step && !n.loan.hidden).length;
  const scope = view === "all" ? visible : visible.filter((l) => l.lender === view || l.holder === view);
  const stats = {
    apps: scope.filter((l) => view === "all" || l.lender === view).length,
    sealed: scope.filter((l) => (view === "all" || l.lender === view) && (l.status === "approved" || l.status === "released")).length,
    blocked: scope.filter((l) => l.status === "blocked").length,
    declined: scope.filter((l) => (view === "all" || l.lender === view) && (l.status === "declined" || l.decision?.outcome === "declined")).length,
    open: notes.filter((n) => n.step && !n.loan.hidden && (view === "all" || n.lender === view)).length,
    lent: scope.filter((l) => l.claimedAt && (view === "all" || l.lender === view)).reduce((s, l) => s + l.amount, 0),
  };
  const columnStats = (l: LenderInfo) => {
    const mine = visible.filter((x) => x.lender === l.id);
    return {
      held: mine.filter((x) => x.status === "approved").length,
      lent: mine.filter((x) => x.claimedAt && x.status !== "released").reduce((s, x) => s + x.amount, 0),
      balance: chain?.lenders?.find((x) => x.id === l.id)?.balanceEth,
    };
  };
  const shown = view === "all" ? LENDERS : LENDERS.filter((l) => l.id === view);
  const acting = lenderById(view);

  return (
    <div className={`dash band-dark${acting ? " is-single" : ""}`} ref={root}>
      <header className="dash-top">
        <div className="dash-title">
          <span className="eyebrow"><span className="live-dot" aria-hidden /> Live · {networkLabel}</span>
          <h1>{acting ? `Acting as ${acting.name}` : "Lender dashboard"}</h1>
          <p className="muted">
            {acting
              ? `Everything ${acting.short} sees and does: its applications, the questions other lenders ask it, and charges to upload.`
              : "What the lenders see as the room borrows. Values stay here, off-chain. SoleClaim only ever sees fingerprints."}
          </p>
        </div>
        <div className="dash-qr glass">
          <Qr url={borrowUrl} />
          <div>
            <b>Borrow now</b>
            <span className="mono">{borrowUrl.replace(/^https?:\/\//, "")}</span>
            <span className="muted small">Demo money. Make up a company and a property.</span>
          </div>
        </div>
      </header>

      <nav className="dash-switch" aria-label="Choose a lender">
        <button className={view === "all" ? "is-on" : ""} onClick={() => setView("all")} aria-pressed={view === "all"}>
          Both lenders <kbd>0</kbd>
          {LENDERS.reduce((s, l) => s + todo(l.id), 0) > 0 && <span className="badge">{LENDERS.reduce((s, l) => s + todo(l.id), 0)}</span>}
        </button>
        {LENDERS.map((l, i) => (
          <button key={l.id} className={view === l.id ? "is-on" : ""} onClick={() => setView(l.id)} aria-pressed={view === l.id}>
            {l.name} <kbd>{i + 1}</kbd>
            {todo(l.id) > 0 && <span className="badge">{todo(l.id)}</span>}
          </button>
        ))}
      </nav>

      <div className="dash-stats">
        <div><b>{stats.apps}</b><span>Applications</span></div>
        <div className="tone-ok"><b>{stats.sealed}</b><span>Sealed</span></div>
        <div className="tone-bad"><b>{stats.blocked}</b><span>Double pledges blocked</span></div>
        <div className="tone-warn"><b>{stats.declined}</b><span>Declined</span></div>
        <div className="tone-warn"><b>{stats.open}</b><span>Actions waiting</span></div>
        <div><b>{gbp(stats.lent)}</b><span>Demo money lent</span></div>
      </div>

      {err && <p className="demo-banner tone-warn dash-err" role="alert">{err}</p>}

      <div className="dash-cols" style={{ ["--cols" as string]: shown.length }}>
        {shown.map((l) => {
          const cs = columnStats(l);
          const list = notes
            .filter((n) => n.lender === l.id && (showHidden || !n.loan.hidden))
            // Things to do first, then newest.
            .sort((a, b) => Number(Boolean(b.step)) - Number(Boolean(a.step)) || b.at - a.at)
            .slice(0, 80);
          return (
            <section key={l.id} className="dash-col glass" aria-label={`${l.name} notifications`}>
              <header className="dash-col-head">
                <div>
                  <h2>{l.name}</h2>
                  <span className="mono small muted">
                    Up to {pct(l.maxLtv)} LTV{cs.balance ? ` · ${Number(cs.balance).toFixed(4)} test ETH` : ""}
                  </span>
                </div>
                <div className="dash-col-stats">
                  {todo(l.id) > 0 && <span className="warn-text"><b>{todo(l.id)}</b> to do</span>}
                  <span><b>{cs.held}</b> held</span>
                  <span><b>{gbp(cs.lent)}</b> out</span>
                </div>
              </header>
              {list.length === 0 ? (
                <p className="feed-empty muted">No notifications yet. Scan the QR code and apply to {l.short}.</p>
              ) : (
                <ul className="notes">
                  {list.map((n) => (
                    <NoteCard key={n.key} note={n} all={loans} now={now} fresh={fresh.has(n.key)} busy={busyId === n.loan.id} onAct={(a, x) => act(n.loan, a, x)} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <footer className="dash-tools">
        <button className="btn btn-ghost btn-sm" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}>
          Full screen
        </button>
        <label className="dash-check">
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show hidden
        </label>
        <span className="muted small">
          {feed ? `${feed.total} applications stored (${feed.storage})` : "Loading…"} · refreshes every 2.5s · keys 0–{LENDERS.length} switch lender
        </span>
        <span className="dash-spacer" />
        {confirmReset ? (
          <>
            <span className="small bad-text">Clear every application and property owner? (The chain keeps its record.)</span>
            <button className="btn btn-ghost btn-sm" onClick={async () => { setConfirmReset(false); await team(key, { action: "reset", confirm: "RESET" }).catch((e) => setErr(e.message)); seen.current.clear(); load(); }}>
              Yes, reset
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
          </>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(true)}>Reset demo</button>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => { writeToken(""); setKey(""); setFeed(null); }}>
          Lock
        </button>
      </footer>
    </div>
  );
}
