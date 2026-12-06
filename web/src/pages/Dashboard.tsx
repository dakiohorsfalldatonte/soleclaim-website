import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { LENDERS, lenderById, type LenderInfo } from "../content/lenders";
import { borrowerId, type Loan } from "../content/loan-types";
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
};

/** "£800,000 value − £480,000 already lent = £320,000 free" */
const equityLine = (d: NonNullable<Loan["decision"]>) =>
  d.basis === undefined ? "" : `${gbp(d.basis)} value − ${gbp(d.outstanding ?? 0)} already lent = ${gbp(d.available ?? 0)} free`;

function notesFor(loan: Loan): Note[] {
  const lender = lenderById(loan.lender);
  const holder = lenderById(loan.holder);
  const prior = lenderById(loan.priorLoan?.lender);
  const out: Note[] = [];
  const base = { loan, at: loan.updatedAt, role: "applicant" as const, lender: loan.lender, key: `${loan.id}:a` };
  const who = `${loan.company} · ${gbp(loan.amount)} on ${gbp(loan.value)} (LTV ${pct(loan.ltv)})`;
  const d = loan.decision;
  const v = loan.verify;

  switch (loan.status) {
    case "sending":
    case "pending":
      out.push({
        ...base,
        tone: "info",
        kind: loan.rank > 1 ? "Uploading 2nd charge" : "New application",
        title: who,
        detail: loan.rank > 1 ? "The borrower signed. Uploading the charge to the chain…" : "Value check passed. Asking SoleClaim…",
      });
      break;
    case "declined":
      out.push(
        d
          ? { ...base, tone: "warn", kind: "Declined · not enough equity", title: who, detail: `${equityLine(d)}. Asked ${gbp(loan.amount)}.` }
          : { ...base, tone: "warn", kind: "Declined · credit policy", title: who, detail: `Over ${lender?.short}'s ${pct(lender?.maxLtv ?? 0)} limit. No SoleClaim check needed.` },
      );
      break;
    case "offer":
      out.push({ ...base, tone: "info", kind: "Auto-approved · 2nd charge", title: who, detail: "It fits in the equity left. Uploads as soon as the borrower signs on their phone." });
      break;
    case "ready":
      out.push({ ...base, tone: "info", kind: "Borrower signed", title: who, detail: `Charge ${loan.rank} on ${loan.title}, behind ${prior?.short ?? "the first lender"}.` });
      break;
    case "approved":
      out.push(
        loan.rank > 1
          ? { ...base, tone: "warn", kind: "Sealed · 2nd charge", title: who, detail: `Ranks behind ${prior?.short}'s ${gbp(loan.priorLoan?.amount ?? 0)}. Checked automatically against the equity left.` }
          : loan.earlierCharges
            ? { ...base, tone: "warn", kind: "Sealed · 2nd charge on title", title: who, detail: `${loan.earlierCharges} earlier charge(s) on ${loan.title}. It fitted in the equity left.` }
            : { ...base, tone: "ok", kind: "Sealed · safe to lend", title: who, detail: `Charge ${loan.title} is now pledged to ${lender?.short}.` },
      );
      if (loan.rank > 1 && prior)
        out.push({ ...base, key: `${loan.id}:p`, lender: prior.id, role: "holder", tone: "info", kind: "2nd charge behind yours", title: `${lender?.short} registered charge ${loan.rank} on ${loan.title}`, detail: `${loan.company} · ${gbp(loan.amount)}. Yours still ranks first.` });
      break;
    case "blocked":
      out.push({
        ...base,
        tone: d?.outcome === "offered" ? "info" : "bad",
        kind: !d ? "Blocked · checking equity" : d.outcome === "offered" ? "Blocked · auto-approved as 2nd charge" : "Blocked · auto-declined",
        title: who,
        detail: d
          ? d.outcome === "offered"
            ? `${equityLine(d)}. ${gbp(loan.amount)} fits: offered as a second charge.`
            : d.basis !== undefined
              ? `${equityLine(d)}. Asked ${gbp(loan.amount)}: too much.`
              : d.reason
          : `${loan.title} is already pledged to ${holder?.name ?? "another lender"}. Asking its system for its figures…`,
      });
      if (holder)
        out.push({
          ...base,
          key: `${loan.id}:h`,
          lender: holder.id,
          role: "holder",
          tone: "bad",
          kind: v?.status === "approved" ? "Watch alert · answered automatically" : "Watch alert",
          title: `${loan.company} (${borrowerId(loan.borrower)}) offered your charge ${loan.title} to ${lender?.short}`,
          detail:
            v?.status === "approved" && v.answer
              ? `Your system confirmed your ${gbp(v.answer.loanAmount)} loan on ${gbp(v.answer.valuation)} to ${lender?.short} · signed ${shortHex(v.signature ?? "", 6, 4)}. Any new loan ranks behind yours.`
              : "The borrower signed it. The attempt is on the public record.",
        });
      break;
    case "released":
      out.push({ ...base, tone: "info", kind: "Repaid · released", title: who, detail: `${loan.title} is free to pledge again.` });
      break;
    case "failed":
      out.push({ ...base, tone: "warn", kind: "Didn't go through", title: who, detail: loan.reason });
      break;
  }
  return out;
}

function NoteCard(props: { note: Note; now: number; fresh: boolean; onAct: (action: string, extra?: object) => void; busy: boolean }) {
  const { note, now, fresh, onAct, busy } = props;
  const { loan } = note;
  const tx = loan.release?.txHash ?? loan.txHash;
  const txUrl = tx ? explorer.tx(tx) : undefined;
  return (
    <li className={`note tone-${note.tone}${fresh ? " is-fresh" : ""}${loan.hidden ? " is-hidden" : ""}`}>
      <div className="note-top">
        <span className="note-kind">{note.kind}</span>
        <span className="note-time">{ago(note.at, now)}</span>
      </div>
      <p className="note-title">{note.title}</p>
      {note.detail && <p className="note-detail">{note.detail}</p>}
      {loan.claimedAt && note.role === "applicant" && loan.status !== "released" && (
        <p className="note-detail ok-text">Borrower claimed {gbp(loan.amount)} (demo money) · {loan.claimRef}</p>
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

/** "Just now": the latest application and what the lenders' systems decided, big enough to read from the back of the room. */
function Spotlight({ note, now }: { note?: Note; now: number }) {
  if (!note)
    return (
      <section className="spot tone-info" aria-live="polite">
        <span className="spot-kind">Waiting for the first application</span>
        <p className="spot-title">Scan the QR code and borrow: your application appears here, and the lenders decide automatically.</p>
      </section>
    );
  const { loan } = note;
  const lender = lenderById(loan.lender);
  const icon = note.tone === "ok" ? "✓" : note.tone === "bad" ? "✕" : note.tone === "warn" ? "!" : "…";
  return (
    <section key={`${note.key}:${note.at}`} className={`spot tone-${note.tone}`} aria-live="polite" aria-label="Latest decision">
      <span className="spot-icon" aria-hidden>{icon}</span>
      <div className="spot-main">
        <div className="spot-top">
          <span className="spot-label">Just now</span>
          <span className="spot-kind">{note.kind}</span>
          <span className="spot-time">{ago(note.at, now)}</span>
        </div>
        <p className="spot-title">
          {loan.company} asked {lender?.name ?? loan.lender} for <b>{gbp(loan.amount)}</b>
        </p>
        {note.detail && <p className="spot-detail">{note.detail}</p>}
      </div>
      <span className="spot-who mono">
        {borrowerId(loan.borrower)}
        <br />
        {loan.title}
        {loan.txHash && (
          <>
            <br />
            {explorer.tx(loan.txHash) ? (
              <a href={explorer.tx(loan.txHash)} target="_blank" rel="noreferrer">tx {shortHex(loan.txHash, 6, 4)} ↗</a>
            ) : (
              <>tx {shortHex(loan.txHash, 6, 4)}</>
            )}
          </>
        )}
        {loan.block && (
          <>
            <br />
            block #{Number(loan.block).toLocaleString("en-GB")}
          </>
        )}
      </span>
    </section>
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
    <section className="section band-dark dash-login-wrap">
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
  // The QR code opens Borrow with the guided demo, so the room can try it with nobody presenting.
  const borrowUrl = `${window.location.origin}/borrow`;
  const scanUrl = `${borrowUrl}?guide=1`;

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
  const notes = useMemo(() => loans.flatMap((l) => notesFor(l)), [loans]);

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
  const scope = view === "all" ? visible : visible.filter((l) => l.lender === view || l.holder === view);
  const stats = {
    apps: scope.filter((l) => view === "all" || l.lender === view).length,
    sealed: scope.filter((l) => (view === "all" || l.lender === view) && (l.status === "approved" || l.status === "released")).length,
    blocked: scope.filter((l) => l.status === "blocked").length,
    declined: scope.filter((l) => (view === "all" || l.lender === view) && (l.status === "declined" || l.decision?.outcome === "declined")).length,
    seconds: scope.filter((l) => (view === "all" || l.lender === view) && (l.status === "approved" || l.status === "released") && (l.rank > 1 || Boolean(l.earlierCharges))).length,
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
  // The newest decision in view, shown big for the projector.
  const latest = notes
    .filter((n) => n.role === "applicant" && !n.loan.hidden && (view === "all" || n.lender === view || n.loan.holder === view))
    .sort((a, b) => b.at - a.at)[0];
  const shown = view === "all" ? LENDERS : LENDERS.filter((l) => l.id === view);
  const acting = lenderById(view);

  return (
    <div className={`dash${acting ? " is-single" : ""}`} ref={root}>
      <header className="dash-top">
        <div className="dash-title">
          <span className="eyebrow"><span className="live-dot" aria-hidden /> Live · {networkLabel}</span>
          <h1>{acting ? `Acting as ${acting.name}` : "Lender dashboard"}</h1>
          <p className="muted">
            {acting
              ? `Everything ${acting.short}'s system sees and decides: its applications, double-pledge alerts, and second charges checked against the equity left.`
              : "What the lenders see as the room borrows. Values stay here, off-chain. SoleClaim only ever sees fingerprints."}
          </p>
        </div>
        <div className="dash-qr glass">
          <Qr url={scanUrl} />
          <div>
            <b>Try it on your phone</b>
            <span className="mono">{borrowUrl.replace(/^https?:\/\//, "")}</span>
            <ol className="dash-join">
              <li>Scan the code</li>
              <li>Borrow against a made-up property</li>
              <li>Watch the lenders decide, here</li>
            </ol>
          </div>
        </div>
      </header>

      <nav className="dash-switch" aria-label="Choose a lender">
        <button className={view === "all" ? "is-on" : ""} onClick={() => setView("all")} aria-pressed={view === "all"}>
          Both lenders <kbd>0</kbd>
        </button>
        {LENDERS.map((l, i) => (
          <button key={l.id} className={view === l.id ? "is-on" : ""} onClick={() => setView(l.id)} aria-pressed={view === l.id}>
            {l.name} <kbd>{i + 1}</kbd>
          </button>
        ))}
      </nav>

      <div className="dash-stats">
        <div><b>{stats.apps}</b><span>Applications</span></div>
        <div className="tone-ok"><b>{stats.sealed}</b><span>Sealed</span></div>
        <div className="tone-bad"><b>{stats.blocked}</b><span>Double pledges blocked</span></div>
        <div className="tone-warn"><b>{stats.declined}</b><span>Declined (value or equity)</span></div>
        <div className="tone-warn"><b>{stats.seconds}</b><span>2nd charges</span></div>
        <div><b>{gbp(stats.lent)}</b><span>Demo money lent</span></div>
      </div>

      {err && <p className="demo-banner tone-warn dash-err" role="alert">{err}</p>}

      <Spotlight note={latest} now={now} />

      <div className="dash-cols" style={{ ["--cols" as string]: shown.length }}>
        {shown.map((l) => {
          const cs = columnStats(l);
          const list = notes
            .filter((n) => n.lender === l.id && (showHidden || !n.loan.hidden))
            .sort((a, b) => b.at - a.at)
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
                  <span><b>{cs.held}</b> held</span>
                  <span><b>{gbp(cs.lent)}</b> out</span>
                </div>
              </header>
              {list.length === 0 ? (
                <p className="feed-empty muted">No notifications yet. Scan the QR code and apply to {l.short}.</p>
              ) : (
                <ul className="notes">
                  {list.map((n) => (
                    <NoteCard key={n.key} note={n} now={now} fresh={fresh.has(n.key)} busy={busyId === n.loan.id} onAct={(a, x) => act(n.loan, a, x)} />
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
