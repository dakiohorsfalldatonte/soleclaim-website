import { useState, type DragEvent, type FormEvent } from "react";
import type { Hex } from "viem";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { shortHex } from "../lib/chain";
import {
  DECK_TX,
  GROUP_ID,
  INSTRUCTOR_CONTRACT,
  isTxHash,
  normaliseHash,
  readSubmission,
  sepoliaTxUrl,
  sha256File,
  type Submission,
} from "../lib/deck";

type FileState = { name: string; size: number; hash: string } | null;
type ChainState =
  | { state: "idle" }
  | { state: "working" }
  | { state: "error"; message: string }
  | { state: "done"; submissions: Submission[]; via: "browser" | "server" };

export default function VerifyDeck() {
  const [file, setFile] = useState<FileState>(null);
  const [hashing, setHashing] = useState(false);
  const [drag, setDrag] = useState(false);
  const [tx, setTx] = useState(DECK_TX);
  const [chain, setChain] = useState<ChainState>({ state: "idle" });

  async function takeFile(f: File | undefined) {
    if (!f) return;
    setHashing(true);
    try {
      setFile({ name: f.name, size: f.size, hash: await sha256File(f) });
    } finally {
      setHashing(false);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    takeFile(e.dataTransfer.files?.[0]);
  }

  async function readChain(e?: FormEvent) {
    e?.preventDefault();
    const v = tx.trim();
    if (!isTxHash(v)) {
      setChain({ state: "error", message: "A transaction hash is 0x followed by 64 hex characters." });
      return;
    }
    setChain({ state: "working" });
    try {
      const r = await readSubmission(v as Hex);
      setChain({ state: "done", ...r });
    } catch (err) {
      setChain({ state: "error", message: err instanceof Error ? err.message : String(err) });
    }
  }

  const group5 = chain.state === "done" ? chain.submissions.filter((s) => s.groupId === GROUP_ID.toString()) : [];
  const match = file && group5.find((s) => normaliseHash(s.value) === file.hash);
  const verdict =
    file && chain.state === "done"
      ? group5.length === 0
        ? { cls: "warn", text: `That transaction holds no submission from Group ${GROUP_ID}.` }
        : match
          ? { cls: "ok", text: "Match. This exact file was sealed on-chain." }
          : { cls: "bad", text: "No match. This file is not byte-for-byte the one that was submitted." }
      : null;

  return (
    <>
      <PageHeader eyebrow="Verify our deck" title="Like every pledge, our pitch deck was sealed on-chain">
        Before submitting, Group 5 hashed the 10-page pitch PDF and wrote that hash to the course's contract on the Sepolia
        test network (page 11 of our submission). Drop the PDF here to check it is the same file, byte for byte.
      </PageHeader>

      <section className="section band-light">
        <div className="container verify">
          <div className="verify-steps">
            {/* Step 1 */}
            <div className="glass-light verify-card">
              <span className="eyebrow">1 · The file</span>
              <label
                className={`dropzone${drag ? " over" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={onDrop}
              >
                <input id="deck-file" type="file" accept="application/pdf,.pdf" onChange={(e) => takeFile(e.target.files?.[0])} />
                <b>{file ? file.name : "Drop the pitch PDF here, or choose a file"}</b>
                <span className="muted">{file ? `${(file.size / 1024).toFixed(0)} KB` : "It never leaves your browser: the hash is computed here."}</span>
              </label>
              {hashing && <p className="muted">Hashing…</p>}
              {file && (
                <div className="hash-box">
                  <span className="hash-label">SHA-256 of this file</span>
                  <span className="hash-line">{file.hash}</span>
                </div>
              )}
            </div>

            {/* Step 2 */}
            <form className="glass-light verify-card" onSubmit={readChain}>
              <span className="eyebrow">2 · The on-chain record</span>
              <div className="field-row light one">
                <label>
                  <span>Submission transaction on Sepolia</span>
                  <input id="deck-tx" placeholder="0x… (page 11 of our submission)" value={tx} onChange={(e) => setTx(e.target.value)} />
                </label>
              </div>
              <button className="btn btn-primary" type="submit" disabled={chain.state === "working"}>
                {chain.state === "working" ? "Reading Sepolia…" : "Read the record"}
              </button>
              {!DECK_TX && (
                <p className="muted small">Group 5 submits between 5 and 7 December 2026. Once it's done, this box is filled in for you.</p>
              )}
              {chain.state === "error" && (
                <p className="demo-error">
                  {chain.message}{" "}
                  {isTxHash(tx.trim()) && (
                    <a href={sepoliaTxUrl(tx.trim())} target="_blank" rel="noreferrer">Open it on Etherscan ↗</a>
                  )}
                </p>
              )}
              {chain.state === "done" && (
                <div className="hash-box">
                  {chain.submissions.length === 0 ? (
                    <span className="muted">No submission to the course contract was found in that transaction.</span>
                  ) : (
                    chain.submissions.map((s, i) => (
                      <dl key={i} className="kv">
                        <div><dt>Group</dt><dd>{s.groupId}</dd></div>
                        <div><dt>Week</dt><dd>{s.week}</dd></div>
                        <div><dt>Sealed</dt><dd>{new Date(s.at * 1000).toLocaleString("en-GB")} · block {Number(s.block).toLocaleString("en-GB")}</dd></div>
                        <div><dt>Sent by</dt><dd className="mono">{shortHex(s.sender)}</dd></div>
                        <div><dt>Hash on the chain</dt><dd className="mono wrap">{s.value}</dd></div>
                        <div><dt>Proof</dt><dd><a href={sepoliaTxUrl(s.txHash)} target="_blank" rel="noreferrer">See it on Etherscan ↗</a></dd></div>
                      </dl>
                    ))
                  )}
                </div>
              )}
            </form>
          </div>

          {/* Step 3 */}
          <div className={`verdict ${verdict?.cls ?? "idle"}`} aria-live="polite">
            <span className="eyebrow">3 · The result</span>
            {verdict ? (
              <>
                <b>{verdict.text}</b>
                {verdict.cls === "bad" && (
                  <p>Changing even one character in a file gives a completely different hash. So any edit after submission, even re-saving the PDF, shows up here.</p>
                )}
                {verdict.cls === "ok" && <p>The hash you computed matches the value Group {GROUP_ID} wrote to the course contract. Nobody can change that record afterwards.</p>}
              </>
            ) : (
              <p className="muted">Add the file and read the record to compare them.</p>
            )}
          </div>
        </div>
      </section>

      <section className="section band-dark" style={{ paddingTop: 56 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <h2 className="h3" style={{ marginBottom: 14 }}>How the deck was sealed</h2>
          <ol className="honest-list">
            <li>The final 10-page PDF was frozen, then hashed with SHA-256 (in PowerShell: <span className="mono">Get-FileHash -Algorithm SHA256</span>).</li>
            <li>In Remix, connected to Sepolia through MetaMask, we called <span className="mono">submit(5, week, hash)</span> on the course's SubmissionLog contract at <span className="mono">{shortHex(INSTRUCTOR_CONTRACT)}</span>, as taught in the Week 8 workshop.</li>
            <li>The contract emitted a <span className="mono">Submitted</span> event with the hash and a timestamp. That record is page 11 of our submission.</li>
            <li>It is the same idea as SoleClaim: a fingerprint on a public chain proves what existed, and when, without revealing anything else.</li>
          </ol>
        </div>
      </section>
    </>
  );
}
