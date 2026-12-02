import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { LENDERS, lenderById, type LenderInfo } from "../content/lenders";
import type { Loan } from "../lib/borrow";
import { explorer, networkLabel, shortHex } from "../lib/chain";
import { getStatus, type RelayerStatus } from "../lib/demo";
import "../styles/demo.css";
import "../styles/borrow.css";
import "../styles/dashboard.css";

const TOKEN = "soleclaim.teamKey";
const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const ago = (t: number, now: number) => {
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
};
const readToken = () => {
  try {
    return sessionStorage.getItem(TOKEN) ?? "";
  } catch {
    return "";
  }
};
const writeToken = (v: string) => {
  try {
    if (v) sessionStorage.setItem(TOKEN, v);
    else sessionStorage.removeItem(TOKEN);
  } catch {
    /* the dashboard still works for this tab */
  }
};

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
type Note = { key: string; loan: Loan; lender: string; at: number; tone: Tone; kind: string; title: string; detail?: string; role: "applicant" | "holder" };

function notesFor(loan: Loan): Note[] {
  const lender = lenderById(loan.lender);
  const holder = lenderById(loan.holder);
  const out: Note[] = [];
  const base = { loan, at: loan.updatedAt, role: "applicant" as const, lender: loan.lender, key: `${loan.id}:a` };
  const who = `${loan.company} · ${gbp(loan.amount)} on ${gbp(loan.value)} (LTV ${pct(loan.ltv)})`;

  switch (loan.status) {
    case "sending":
    case "pending":
      out.push({ ...base, tone: "info", kind: "New application", title: who, detail: "Value check passed. Asking SoleClaim…" });
      break;
    case "declined":
      out.push({ ...base, tone: "warn", kind: "Declined · credit policy", title: who, detail: `Over ${lender?.short}'s ${pct(lender?.maxLtv ?? 0)} limit. No SoleClaim check needed.` });
      break;
    case "approved":
      out.push(
        loan.earlierCharges
          ? { ...base, tone: "warn", kind: "Sealed · 2nd charge on title", title: who, detail: `${loan.earlierCharges} earlier charge(s) on ${loan.title}. Agree priority with the first lender.` }
          : { ...base, tone: "ok", kind: "Sealed · safe to lend", title: who, detail: `Charge ${loan.title} is now pledged to ${lender?.short}.` },
      );
      break;
    case "blocked":
      out.push({
        ...base,
        tone: loan.verify?.status === "approved" ? "ok" : "bad",
        kind: loan.verify?.status === "approved" ? `Cleared · ${holder?.short} consented` : "Blocked · don't lend",
        title: who,
        detail: `${loan.title} is already pledged to ${holder?.name ?? "another lender"}.`,
      });
      if (holder)
        out.push({
          ...base,
          key: `${loan.id}:h`,
          lender: holder.id,
          role: "holder",
          tone: loan.verify?.status === "requested" ? "warn" : "bad",
          kind: loan.verify?.status === "requested" ? "Verify request · answer needed" : "Watch alert",
          title: `${loan.company} offered your charge ${loan.title} to ${lender?.short}`,
          detail: loan.verify ? undefined : "The borrower signed it. The attempt is on the public record.",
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

function NoteCard({ note, now, fresh, onAct, busy }: { note: Note; now: number; fresh: boolean; onAct: (action: string, extra?: object) => void; busy: boolean }) {
  const { loan } = note;
  const tx = loan.release?.txHash ?? loan.txHash;
  const txUrl = tx ? explorer.tx(tx) : undefined;
  const asking = lenderById(loan.lender);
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

      {note.role === "holder" && loan.verify && (
        <div className="note-verify">
          {loan.verify.message && <blockquote>“{loan.verify.message}”</blockquote>}
          {loan.verify.status === "requested" ? (
            <div className="note-actions">
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAct("verify", { decision: "approve" })}>
                Approve and sign
              </button>
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => onAct("verify", { decision: "decline" })}>
                Decline
              </button>
              <span className="note-detail">Auto-declines {Math.max(0, Math.ceil((loan.verify.requestedAt + 180_000 - now) / 1000))}s</span>
            </div>
          ) : (
            <p className={`note-detail ${loan.verify.status === "approved" ? "ok-text" : "bad-text"}`}>
              {loan.verify.status === "approved"
                ? `You signed: ${asking?.short} may lend alongside you · ${shortHex(loan.verify.signature ?? "", 8, 6)}`
                : loan.verify.by === "auto"
                  ? "No answer in time, so the answer was no."
                  : "You declined."}
            </p>
          )}
        </div>
      )}

      <div className="note-foot">
        <span className="mono">{loan.title} · {loan.chargeDate}</span>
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
          <p className="muted">What Northgate and Elm Street see as the room borrows. Enter the team password.</p>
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
  const seen = useRef(new Map<string, number>());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const root = useRef<HTMLDivElement>(null);
  const borrowUrl = `${window.location.origin}/borrow`;

  useEffect(() => {
    document.title = "Lender dashboard · SoleClaim";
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
    const t = setInterval(load, 2500);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(t);
      clearInterval(c);
    };
  }, [key, load]);

  useEffect(() => {
    if (!key) return;
    const get = () => getStatus().then(setChain).catch(() => undefined);
    get();
    const t = setInterval(get, 60_000);
    return () => clearInterval(t);
  }, [key]);

  const notes = useMemo(() => (feed?.loans ?? []).flatMap(notesFor), [feed]);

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

  const loans = feed?.loans ?? [];
  const visible = loans.filter((l) => !l.hidden);
  const stats = {
    apps: visible.length,
    sealed: visible.filter((l) => l.status === "approved" || l.status === "released").length,
    blocked: visible.filter((l) => l.status === "blocked").length,
    declined: visible.filter((l) => l.status === "declined").length,
    open: visible.filter((l) => l.verify?.status === "requested").length,
    lent: visible.filter((l) => l.claimedAt).reduce((s, l) => s + l.amount, 0),
  };
  const columnStats = (l: LenderInfo) => {
    const mine = visible.filter((x) => x.lender === l.id);
    return {
      held: mine.filter((x) => x.status === "approved").length,
      lent: mine.filter((x) => x.claimedAt && x.status !== "released").reduce((s, x) => s + x.amount, 0),
      balance: chain?.lenders?.find((x) => x.id === l.id)?.balanceEth,
    };
  };

  return (
    <div className="dash band-dark" ref={root}>
      <header className="dash-top">
        <div className="dash-title">
          <span className="eyebrow"><span className="live-dot" aria-hidden /> Live · {networkLabel}</span>
          <h1>Lender dashboard</h1>
          <p className="muted">What the lenders see as the room borrows. Values stay here, off-chain. SoleClaim only ever sees fingerprints.</p>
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

      <div className="dash-stats">
        <div><b>{stats.apps}</b><span>Applications</span></div>
        <div className="tone-ok"><b>{stats.sealed}</b><span>Sealed</span></div>
        <div className="tone-bad"><b>{stats.blocked}</b><span>Double pledges blocked</span></div>
        <div className="tone-warn"><b>{stats.declined}</b><span>Declined on value</span></div>
        <div className="tone-warn"><b>{stats.open}</b><span>Verify requests open</span></div>
        <div><b>{gbp(stats.lent)}</b><span>Demo money lent</span></div>
      </div>

      {err && <p className="demo-banner tone-warn dash-err" role="alert">{err}</p>}

      <div className="dash-cols" style={{ ["--cols" as string]: LENDERS.length }}>
        {LENDERS.map((l) => {
          const cs = columnStats(l);
          const list = notes
            .filter((n) => n.lender === l.id && (showHidden || !n.loan.hidden))
            .sort((a, b) => b.at - a.at)
            .slice(0, 60);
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
          {feed ? `${feed.total} applications stored (${feed.storage})` : "Loading…"} · refreshes every 2.5s
        </span>
        <span className="dash-spacer" />
        {confirmReset ? (
          <>
            <span className="small bad-text">Clear every application? (The chain keeps its record.)</span>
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
