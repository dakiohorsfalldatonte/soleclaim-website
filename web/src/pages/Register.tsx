import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { isHex, type Address, type Hex } from "viem";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import {
  chargesOnTitle,
  contractAddress,
  explorer,
  networkLabel,
  readHistory,
  readTotals,
  shortHex,
  type HistoryRecord,
  type RegistryTotals,
} from "../lib/chain";
import { checkPledge, getStatus, makeFingerprints } from "../lib/demo";

const KIND_LABEL: Record<HistoryRecord["kind"], { text: string; cls: string }> = {
  Sealed: { text: "Sealed", cls: "ok" },
  DoublePledgeAttempt: { text: "Blocked attempt", cls: "bad" },
  Released: { text: "Released", cls: "info" },
};

type Lookup =
  | { state: "idle" }
  | { state: "working" }
  | { state: "error"; message: string }
  | {
      state: "done";
      fingerprint: Hex;
      pledged: boolean;
      lender: Address;
      sealedAt: bigint;
      attempts: bigint;
      titleCharges?: bigint;
    };

export default function Register() {
  const [totals, setTotals] = useState<RegistryTotals | null>(null);
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [nextEnd, setNextEnd] = useState<number | null>(null);
  const [length, setLength] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<"title" | "fp">("title");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [fpInput, setFpInput] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });

  const label = (a: string) => labels[a.toLowerCase()];

  const loadPage = useCallback(async (end?: number) => {
    if (!contractAddress) return;
    try {
      const page = await readHistory(contractAddress, end, 25);
      setLength(page.length);
      setRecords((r) => (end === undefined ? page.records : [...r, ...page.records]));
      setNextEnd(page.start > 0 ? page.start : null);
    } catch {
      setLoadError(`Couldn't read the register from ${networkLabel} just now. Try again in a moment.`);
    }
  }, []);

  useEffect(() => {
    if (!contractAddress) return;
    loadPage();
    readTotals(contractAddress).then(setTotals).catch(() => undefined);
    getStatus()
      .then((s) => {
        const map: Record<string, string> = {};
        s.lenders?.forEach((l) => (map[l.address.toLowerCase()] = l.id === "northgate" ? "Northgate (demo)" : "Elm Street (demo)"));
        setLabels(map);
      })
      .catch(() => undefined);
  }, [loadPage]);

  async function runLookup(e: FormEvent) {
    e.preventDefault();
    if (!contractAddress) return;
    setLookup({ state: "working" });
    try {
      let fingerprint: Hex;
      let soft: Hex | undefined;
      if (mode === "title") {
        if (!title.trim() || !date) throw new Error("Enter a title number and the charge date.");
        const f = await makeFingerprints(title, date);
        fingerprint = f.fingerprint;
        soft = f.softFingerprint;
      } else {
        const v = fpInput.trim();
        if (!isHex(v) || v.length !== 66) throw new Error("A fingerprint is 0x followed by 64 hex characters.");
        fingerprint = v as Hex;
      }
      const c = await checkPledge(fingerprint);
      const titleCharges = soft ? await chargesOnTitle(contractAddress, soft) : undefined;
      setLookup({ state: "done", fingerprint, ...c, titleCharges });
    } catch (err) {
      setLookup({ state: "error", message: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <>
      <PageHeader eyebrow={`Public register · ${networkLabel}`} title="Every pledge, readable by anyone">
        Every sealed pledge, blocked attempt and release, read straight from the contract's own storage. There is no
        database in between, and nothing here can be edited, including by us.
      </PageHeader>

      {!contractAddress ? (
        <section className="section band-light">
          <div className="container placeholder" style={{ minHeight: "30vh" }}>
            <span className="pill warn">Awaiting deployment</span>
            <p className="lede">The register fills in as soon as the demo contract is deployed on Sepolia.</p>
            <Link to="/demo" className="btn btn-ghost" style={{ justifySelf: "start" }}>See how the demo works</Link>
          </div>
        </section>
      ) : (
        <>
          <section className="section band-light" style={{ paddingBottom: 40 }} aria-labelledby="lookup-h">
            <div className="container split">
              <div className="section-head">
                <span className="eyebrow">Free check</span>
                <h2 id="lookup-h" className="h2">Is this charge already pledged?</h2>
                <p className="lede">
                  A check is a free read of the register. Type a title and charge date (your browser turns them into the
                  fingerprint with the demo key) or paste a fingerprint.
                </p>
              </div>
              <form className="lookup glass-light" onSubmit={runLookup}>
                <div className="tabs" role="tablist" aria-label="Look up by">
                  <button type="button" role="tab" aria-selected={mode === "title"} className={mode === "title" ? "on" : ""} onClick={() => setMode("title")}>Title and date</button>
                  <button type="button" role="tab" aria-selected={mode === "fp"} className={mode === "fp" ? "on" : ""} onClick={() => setMode("fp")}>Fingerprint</button>
                </div>
                {mode === "title" ? (
                  <div className="field-row light">
                    <label>
                      <span>Title number</span>
                      <input id="reg-title" placeholder="e.g. TGL 482193" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </label>
                    <label>
                      <span>Charge date</span>
                      <input id="reg-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                    </label>
                  </div>
                ) : (
                  <div className="field-row light one">
                    <label>
                      <span>Fingerprint</span>
                      <input id="reg-fp" placeholder="0x…" value={fpInput} onChange={(e) => setFpInput(e.target.value)} />
                    </label>
                  </div>
                )}
                <button className="btn btn-primary" type="submit" disabled={lookup.state === "working"}>
                  {lookup.state === "working" ? "Checking…" : "Check the register"}
                </button>
                <div aria-live="polite">
                  {lookup.state === "error" && <p className="demo-error">{lookup.message}</p>}
                  {lookup.state === "done" && (
                    <div className={`lookup-result ${lookup.pledged ? "bad" : "ok"}`}>
                      <span className={`pill ${lookup.pledged ? "bad" : "ok"}`}>
                        <span className="dot" /> {lookup.pledged ? "Pledged to a member" : "No registered pledge"}
                      </span>
                      <span className="mono small">{shortHex(lookup.fingerprint, 10, 8)}</span>
                      {lookup.pledged ? (
                        <p>
                          Held by member <span className="mono">{shortHex(lookup.lender)}</span>
                          {label(lookup.lender) ? ` (${label(lookup.lender)})` : ""} since{" "}
                          {new Date(Number(lookup.sealedAt) * 1000).toLocaleString("en-GB")}. {lookup.attempts.toString()} blocked
                          attempt(s) on record. Don't lend against it without the holding lender's signed consent.
                        </p>
                      ) : (
                        <p>
                          Nothing registered for this charge. That means "no registered pledge", not "no pledge anywhere":
                          lenders who never joined can't be seen.
                        </p>
                      )}
                      {lookup.titleCharges !== undefined && lookup.titleCharges > (lookup.pledged ? 1n : 0n) && (
                        <p className="warn-line">
                          Warning: {(lookup.titleCharges - (lookup.pledged ? 1n : 0n)).toString()} other charge(s) have been
                          registered on this title. A second charge is allowed, but check its priority.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </form>
            </div>
          </section>

          <section className="section band-light" style={{ paddingTop: 0 }} aria-labelledby="log-h">
            <div className="container">
              <div className="register-head">
                <h2 id="log-h" className="h3">Register history, newest first</h2>
                <div className="register-stats num">
                  <span><b className="ok-text">{totals?.sealed.toString() ?? "–"}</b> sealed</span>
                  <span><b className="bad-text">{totals?.attempts.toString() ?? "–"}</b> blocked</span>
                  <span><b>{totals?.released.toString() ?? "–"}</b> released</span>
                  {explorer.address(contractAddress) && (
                    <a href={explorer.address(contractAddress)} target="_blank" rel="noreferrer" className="mono">
                      {shortHex(contractAddress)} ↗
                    </a>
                  )}
                </div>
              </div>
              {loadError && <p className="demo-error">{loadError}</p>}
              <div className="table-wrap">
                <table className="compare register-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">When</th>
                      <th scope="col">What happened</th>
                      <th scope="col">Fingerprint</th>
                      <th scope="col">Member</th>
                      <th scope="col">Borrower</th>
                    </tr>
                  </thead>
                  <tbody>
                    {length === 0 && (
                      <tr><td colSpan={6} className="muted">Nothing registered yet. Run the <Link to="/demo">live demo</Link> to add the first entries.</td></tr>
                    )}
                    {length === null && !loadError && (
                      <tr><td colSpan={6} className="muted">Reading the register…</td></tr>
                    )}
                    {records.map((r) => (
                      <tr key={r.index}>
                        <td className="mono">{r.index + 1}</td>
                        <td className="num">{new Date(r.at * 1000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                        <td><span className={`pill ${KIND_LABEL[r.kind].cls}`}>{KIND_LABEL[r.kind].text}</span></td>
                        <td>
                          <button
                            type="button"
                            className="linklike mono"
                            title="Check this fingerprint"
                            onClick={() => {
                              setMode("fp");
                              setFpInput(r.fingerprint);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            {shortHex(r.fingerprint, 8, 6)}
                          </button>
                        </td>
                        <td className="mono">{shortHex(r.lender)}{label(r.lender) && <small className="muted"> · {label(r.lender)}</small>}</td>
                        <td className="mono">{shortHex(r.borrower)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {nextEnd !== null && (
                <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => loadPage(nextEnd)}>
                  Load older entries
                </button>
              )}
              <p className="table-note">
                Members appear as coded IDs (their address on the chain). The two demo lenders are named because they are
                fictional. In production, only SoleClaim's membership records link an ID to a lender.
              </p>
            </div>
          </section>
        </>
      )}
    </>
  );
}
