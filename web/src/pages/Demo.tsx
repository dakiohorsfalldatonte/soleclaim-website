import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Address, Hex } from "viem";
import "../styles/demo.css";
import { contractAddress, explorer, networkLabel, shortHex } from "../lib/chain";
import {
  checkPledge,
  getStatus,
  makeFingerprints,
  newBorrower,
  newCharge,
  signConsent,
  submitPledge,
  submitRelease,
  waitForTx,
  type LenderId,
  type RelayerStatus,
} from "../lib/demo";

type StepId = 1 | 2 | 3 | 4;
type StepState = "locked" | "ready" | "working" | "done" | "error";
type Tone = "ok" | "bad" | "info" | "warn";
type FeedItem = { id: number; tone: Tone; kind: string; title: string; detail?: string; hash?: Hex; block?: bigint; time: string };
type TxResult = { signature?: Hex; txHash?: Hex; block?: bigint; gas?: bigint };

const initialSteps: Record<StepId, StepState> = { 1: "ready", 2: "locked", 3: "locked", 4: "locked" };
const now = () => new Date().toLocaleTimeString("en-GB");

function TxLink({ hash }: { hash?: Hex }) {
  if (!hash) return null;
  const url = explorer.tx(hash);
  return url ? (
    <a className="mono" href={url} target="_blank" rel="noreferrer">{shortHex(hash, 8, 6)} ↗</a>
  ) : (
    <span className="mono">{shortHex(hash, 8, 6)}</span>
  );
}

function StepShell(props: { n: StepId; state: StepState; title: string; who: string; children: ReactNode }) {
  const label = { locked: "Waiting", ready: "Ready", working: "Working…", done: "Done", error: "Needs attention" }[props.state];
  return (
    <li className={`demo-step glass is-${props.state}`} aria-busy={props.state === "working"}>
      <div className="demo-step-head">
        <span className="step-num">{props.state === "done" ? "✓" : props.n}</span>
        <div>
          <h2 className="demo-step-title">{props.title}</h2>
          <span className="demo-who">{props.who}</span>
        </div>
        <span className={`demo-state s-${props.state}`}>{label}</span>
      </div>
      <div className="demo-step-body">{props.children}</div>
    </li>
  );
}

export default function Demo() {
  const [charge, setCharge] = useState(newCharge);
  const [fps, setFps] = useState<Awaited<ReturnType<typeof makeFingerprints>> | null>(null);
  const borrower = useRef(newBorrower());
  const [status, setStatus] = useState<RelayerStatus | null>(null);
  const [steps, setSteps] = useState(initialSteps);
  const [errors, setErrors] = useState<Partial<Record<StepId, string>>>({});
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [reg, setReg] = useState<TxResult>({});
  const [dbl, setDbl] = useState<TxResult & { holding?: Address; attempting?: Address }>({});
  const [check, setCheck] = useState<Awaited<ReturnType<typeof checkPledge>> | null>(null);
  const [rel, setRel] = useState<TxResult & { freeAfter?: boolean }>({});
  const feedId = useRef(0);

  useEffect(() => {
    if (!contractAddress) return;
    getStatus().then(setStatus).catch(() => setStatus({ configured: false, error: "The relayer could not be reached." }));
  }, []);

  const lender = useCallback(
    (id: LenderId) => status?.lenders?.find((l) => l.id === id)?.address as Address | undefined,
    [status],
  );
  const live = Boolean(contractAddress && status?.configured && status.ready);

  const setStep = (n: StepId, s: StepState) => setSteps((p) => ({ ...p, [n]: s }));
  const setError = (n: StepId, msg?: string) => setErrors((p) => ({ ...p, [n]: msg }));
  const add = (item: Omit<FeedItem, "id" | "time">) => {
    const id = ++feedId.current;
    setFeed((f) => [{ ...item, id, time: now() }, ...f]);
    return id;
  };
  const update = (id: number, patch: Partial<FeedItem>) => setFeed((f) => f.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  // ---------- Step 1 ----------
  async function runFingerprint() {
    setStep(1, "working");
    const f = await makeFingerprints(charge.title, charge.chargeDate);
    setFps(f);
    add({ tone: "info", kind: "Off-chain", title: "Northgate made a keyed fingerprint", detail: shortHex(f.fingerprint, 10, 8) });
    setStep(1, "done");
    setStep(2, "ready");
  }

  // ---------- Step 2 ----------
  async function runRegister() {
    if (!fps) return;
    const northgate = lender("northgate");
    if (!northgate) return;
    setStep(2, "working");
    setError(2);
    try {
      // "Try again" after a hiccup: if the transaction was already sent, wait for it instead of sending another.
      let { signature, txHash } = reg;
      if (!signature || !txHash) {
        const consent = await signConsent(borrower.current, fps.fingerprint, northgate);
        signature = consent.signature;
        setReg({ signature });
        add({ tone: "info", kind: "Signature", title: "Brightwater signed consent for Northgate", detail: shortHex(signature, 10, 8) });
        ({ txHash } = await submitPledge({
          lender: "northgate",
          fingerprint: fps.fingerprint,
          softFingerprint: fps.softFingerprint,
          borrower: borrower.current.address,
          deadline: consent.deadline,
          signature,
        }));
        setReg({ signature, txHash });
      }
      const fid = add({ tone: "warn", kind: "Transaction", title: "Northgate sent registerPledge()", detail: "Waiting for a block…", hash: txHash });
      const { receipt, events } = await waitForTx(txHash);
      if (!events.some((e) => e.eventName === "Pledged")) throw new Error("The transaction confirmed, but no pledge was sealed.");
      setReg({ signature, txHash, block: receipt.blockNumber, gas: receipt.gasUsed });
      update(fid, { tone: "ok", title: "Pledge sealed to Northgate", detail: `Pledged event · gas ${receipt.gasUsed.toLocaleString("en-GB")}`, block: receipt.blockNumber });
      setStep(2, "done");
      setStep(3, "ready");
    } catch (e) {
      setStep(2, "error");
      setError(2, message(e));
    }
  }

  // ---------- Step 3 ----------
  async function runDouble() {
    if (!fps) return;
    const elm = lender("elmstreet");
    if (!elm) return;
    setStep(3, "working");
    setError(3);
    try {
      let { signature, txHash } = dbl;
      if (!signature || !txHash) {
        const consent = await signConsent(borrower.current, fps.fingerprint, elm);
        signature = consent.signature;
        setDbl({ signature });
        add({ tone: "info", kind: "Signature", title: "Victor signed the same loan to Elm Street", detail: shortHex(signature, 10, 8) });
        ({ txHash } = await submitPledge({
          lender: "elmstreet",
          fingerprint: fps.fingerprint,
          softFingerprint: fps.softFingerprint,
          borrower: borrower.current.address,
          deadline: consent.deadline,
          signature,
        }));
        setDbl({ signature, txHash });
      }
      const fid = add({ tone: "warn", kind: "Transaction", title: "Elm Street sent registerPledge()", detail: "Waiting for a block…", hash: txHash });
      const { receipt, events } = await waitForTx(txHash);
      const attempt = events.find((e) => e.eventName === "DoublePledgeAttempt");
      if (!attempt || attempt.eventName !== "DoublePledgeAttempt") throw new Error("Expected the attempt to be recorded, but it was not.");
      setDbl({
        signature,
        txHash,
        block: receipt.blockNumber,
        gas: receipt.gasUsed,
        holding: attempt.args.holdingLender,
        attempting: attempt.args.attemptingLender,
      });
      update(fid, { tone: "bad", title: "Not sealed: double pledge recorded", detail: "DoublePledgeAttempt event, with Victor's signature", block: receipt.blockNumber });
      add({ tone: "bad", kind: "Watch alert", title: "To Northgate: an asset you hold was pledged again", detail: "Sent by the off-chain alert service" });
      add({ tone: "bad", kind: "Alert", title: "To Elm Street: this charge is already pledged. Don't lend.", detail: "Sent by the off-chain alert service" });
      setStep(3, "done");
      setStep(4, "ready");
    } catch (e) {
      setStep(3, "error");
      setError(3, message(e));
    }
  }

  // ---------- Step 4 ----------
  async function runCheck() {
    if (!fps) return;
    setError(4);
    try {
      const c = await checkPledge(fps.fingerprint);
      setCheck(c);
      add({
        tone: c.pledged ? "bad" : "ok",
        kind: "Free check",
        title: c.pledged ? `Check: pledged elsewhere · ${c.attempts.toString()} blocked attempt(s)` : "Check: no registered pledge",
        detail: "Read straight from the contract. No transaction, no fee.",
      });
    } catch (e) {
      setError(4, message(e));
    }
  }

  async function runRelease() {
    if (!fps) return;
    setStep(4, "working");
    setError(4);
    try {
      let txHash = rel.txHash;
      if (!txHash) {
        ({ txHash } = await submitRelease(fps.fingerprint));
        setRel({ txHash });
      }
      const fid = add({ tone: "warn", kind: "Transaction", title: "Northgate sent release()", detail: "Waiting for a block…", hash: txHash });
      const { receipt, events } = await waitForTx(txHash);
      if (!events.some((e) => e.eventName === "Released")) throw new Error("The transaction confirmed, but nothing was released.");
      const after = await checkPledge(fps.fingerprint);
      setCheck(after);
      setRel({ txHash, block: receipt.blockNumber, gas: receipt.gasUsed, freeAfter: !after.pledged });
      update(fid, { tone: "ok", title: "Released by the holding lender", detail: "Released event · the charge can be pledged again", block: receipt.blockNumber });
      setStep(4, "done");
    } catch (e) {
      setStep(4, "error");
      setError(4, message(e));
    }
  }

  function restart() {
    setCharge(newCharge());
    borrower.current = newBorrower();
    setFps(null);
    setSteps(initialSteps);
    setErrors({});
    setFeed([]);
    setReg({});
    setDbl({});
    setCheck(null);
    setRel({});
  }

  const banner = useMemo(() => {
    if (!contractAddress)
      return { tone: "warn", text: "The demo contract isn't deployed yet. Step 1 works now; the on-chain steps switch on as soon as the team deploys it." };
    if (!status) return { tone: "info", text: "Checking the demo lenders…" };
    if (!status.configured) return { tone: "warn", text: status.error ?? "The demo relayer isn't configured yet, so the on-chain steps are paused." };
    if (!status.ready) return { tone: "warn", text: "The demo lenders need topping up with test ETH, so the on-chain steps are paused for now." };
    return { tone: "ok", text: `Connected. Three real transactions on ${networkLabel}, about a minute in total.` };
  }, [status]);

  const blocked = (n: StepId) => steps[n] !== "ready" && steps[n] !== "error";

  return (
    <>
      <section className="section band-dark demo-intro">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Live demo · {networkLabel}</span>
            <h1 className="h2">Watch a double pledge get blocked</h1>
            <p className="lede">
              Brightwater Property Finance pledges one of its loans to Northgate Capital, then tries to pledge the same loan
              to Elm Street Credit. Every step below is a real transaction on the {networkLabel} test network.
            </p>
          </div>
          <div className="cast">
            <div className="cast-card"><span className="pill bad">Borrower</span><b>Brightwater (Victor)</b><span>Signs consent in this browser. Pays nothing.</span></div>
            <div className="cast-card"><span className="pill ok">Lender A</span><b>Northgate Capital</b><span>Growth plan. Registers first.</span></div>
            <div className="cast-card"><span className="pill warn">Lender B</span><b>Elm Street Credit</b><span>Starter plan. Gets offered the same loan.</span></div>
          </div>
          <p className={`demo-banner tone-${banner.tone}`} role="status">{banner.text}</p>
        </div>
      </section>

      <section className="band-dark demo-body">
        <div className="container demo-grid">
          <ol className="demo-steps">
            <StepShell n={1} state={steps[1]} title="Fingerprint the loan" who="Inside Northgate's own system">
              <p>
                The registered charge is the Land Registry title plus the charge date. It becomes a keyed hash, so the
                address, amount and names never leave the lender.
              </p>
              <div className="field-row">
                <label>
                  <span>Title number (fictional)</span>
                  <input id="demo-title" value={charge.title} disabled={steps[1] !== "ready"} onChange={(e) => setCharge({ ...charge, title: e.target.value })} />
                </label>
                <label>
                  <span>Charge date</span>
                  <input id="demo-date" type="date" value={charge.chargeDate} disabled={steps[1] !== "ready"} onChange={(e) => setCharge({ ...charge, chargeDate: e.target.value })} />
                </label>
              </div>
              {fps ? (
                <div className="fp-sample">
                  <span className="muted">{fps.message} →</span>
                  <br />
                  {fps.fingerprint}
                  <br />
                  <span className="muted">Title only (soft fingerprint, warns about other charges): {shortHex(fps.softFingerprint, 10, 8)}</span>
                </div>
              ) : (
                <button className="btn btn-primary" onClick={runFingerprint} disabled={!charge.title.trim() || !charge.chargeDate}>
                  Make the fingerprint
                </button>
              )}
              <p className="demo-note">In the demo your browser does this with a published demo key. In production the key sits in a vault.</p>
            </StepShell>

            <StepShell n={2} state={steps[2]} title="Brightwater signs, Northgate registers" who="Borrower signs · lender submits">
              <p>Brightwater approves this exact pledge with its own key. Northgate sends the fingerprint and the signature to the contract, which runs three checks.</p>
              <ul className="checks">
                <li className={reg.block ? "ok" : ""}>Is Northgate an approved lender?</li>
                <li className={reg.block ? "ok" : ""}>Did Brightwater sign this exact pledge?</li>
                <li className={reg.block ? "ok" : ""}>Is the fingerprint unused?</li>
              </ul>
              {reg.signature && <p className="demo-kv"><span>Brightwater's signature</span><span className="mono">{shortHex(reg.signature, 10, 8)}</span></p>}
              {reg.txHash && <p className="demo-kv"><span>Transaction</span><TxLink hash={reg.txHash} /></p>}
              {reg.block && (
                <p className="result ok">
                  <span className="pill ok"><span className="dot" /> Sealed to Northgate</span>
                  <span>Block {reg.block.toLocaleString("en-GB")} · gas {reg.gas?.toLocaleString("en-GB")}</span>
                </p>
              )}
              {errors[2] && <p className="demo-error" role="alert">{errors[2]}</p>}
              {steps[2] !== "done" && (
                <button className="btn btn-primary" onClick={runRegister} disabled={blocked(2) || !live}>
                  {steps[2] === "working" ? "Waiting for the block…" : steps[2] === "error" ? "Try again" : "Sign and register"}
                </button>
              )}
            </StepShell>

            <StepShell n={3} state={steps[3]} title="Victor pledges the same loan again" who="Brightwater → Elm Street Credit">
              <p>Same title, same charge date, so the same fingerprint. Victor signs a pledge to Elm Street, and Elm Street submits it.</p>
              {dbl.signature && <p className="demo-kv"><span>Victor's signature</span><span className="mono">{shortHex(dbl.signature, 10, 8)}</span></p>}
              {dbl.txHash && <p className="demo-kv"><span>Transaction</span><TxLink hash={dbl.txHash} /></p>}
              {dbl.block && (
                <>
                  <p className="result bad">
                    <span className="pill bad"><span className="dot" /> Not sealed</span>
                    <span>Block {dbl.block.toLocaleString("en-GB")} · the attempt is now permanent evidence</span>
                  </p>
                  <div className="evidence">
                    <span className="eyebrow">DoublePledgeAttempt</span>
                    <p className="demo-kv"><span>Holding lender</span><span className="mono">{shortHex(dbl.holding ?? "")} · Northgate</span></p>
                    <p className="demo-kv"><span>Attempting lender</span><span className="mono">{shortHex(dbl.attempting ?? "")} · Elm Street</span></p>
                    <p className="demo-kv"><span>Borrower's signature</span><span className="mono">{shortHex(dbl.signature ?? "", 10, 8)}</span></p>
                  </div>
                </>
              )}
              {errors[3] && <p className="demo-error" role="alert">{errors[3]}</p>}
              {steps[3] !== "done" && (
                <button className="btn btn-primary" onClick={runDouble} disabled={blocked(3) || !live}>
                  {steps[3] === "working" ? "Waiting for the block…" : steps[3] === "error" ? "Try again" : "Try the double pledge"}
                </button>
              )}
            </StepShell>

            <StepShell n={4} state={steps[4]} title="Check, then release" who="Anyone can check · only the holder releases">
              <p>A check is a free read of the register. When the loan is repaid, Northgate releases the pledge and the charge is free to use again.</p>
              {check && (
                <p className={`result ${check.pledged ? "bad" : "ok"}`}>
                  <span className={`pill ${check.pledged ? "bad" : "ok"}`}><span className="dot" /> {check.pledged ? "Pledged elsewhere" : "No registered pledge"}</span>
                  <span>{check.pledged ? `${check.attempts.toString()} blocked attempt(s) on record` : "Free to pledge"}</span>
                </p>
              )}
              {rel.txHash && <p className="demo-kv"><span>Release transaction</span><TxLink hash={rel.txHash} /></p>}
              {errors[4] && <p className="demo-error" role="alert">{errors[4]}</p>}
              {steps[4] !== "done" ? (
                <div className="cta-row">
                  <button className="btn btn-ghost" onClick={runCheck} disabled={steps[4] === "locked" || steps[4] === "working"}>
                    Run a free check
                  </button>
                  <button className="btn btn-primary" onClick={runRelease} disabled={blocked(4) || !live}>
                    {steps[4] === "working" ? "Waiting for the block…" : "Northgate releases (loan repaid)"}
                  </button>
                </div>
              ) : (
                <div className="cta-row">
                  <button className="btn btn-primary" onClick={restart}>Run it again with a new loan</button>
                  <Link to="/register" className="btn btn-ghost">See it on the public register</Link>
                </div>
              )}
            </StepShell>
          </ol>

          <aside className="feed glass" aria-label="What happened, newest first">
            <div className="feed-head">
              <span className="live-title">Ledger feed</span>
              <span className="muted mono" style={{ fontSize: "0.75rem" }}>newest first</span>
            </div>
            {feed.length === 0 ? (
              <p className="muted feed-empty">Each signature, transaction and alert appears here as it happens, with its block and a link to check it yourself.</p>
            ) : (
              <ul>
                {feed.map((f) => (
                  <li key={f.id} className={`feed-item tone-${f.tone}`}>
                    <span className="feed-kind">{f.kind} · {f.time}</span>
                    <b>{f.title}</b>
                    {f.detail && <span className="feed-detail">{f.detail}</span>}
                    {(f.hash || f.block) && (
                      <span className="feed-detail">
                        {f.block !== undefined && <>Block {f.block.toLocaleString("en-GB")} · </>}
                        <TxLink hash={f.hash} />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </section>

      <section className="section band-light" style={{ paddingTop: 56 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <h2 className="h3" style={{ marginBottom: 14 }}>What's real and what's simulated</h2>
          <ul className="honest-list">
            <li><b>Real:</b> the contract, the fingerprint, Brightwater's signature, and the three transactions, which you can open on {networkLabel === "Sepolia" ? "Etherscan" : "the chain"}.</li>
            <li><b>Real, but fictional parties:</b> Brightwater, Northgate and Elm Street are invented. Their lender wallets are run by our demo relayer, which plays the lenders' loan systems.</li>
            <li><b>Made for this visit:</b> Brightwater's key is generated in your browser for this run only. It holds no money and only signs consent.</li>
            <li><b>Simulated:</b> the alerts. In SoleClaim they come from an off-chain service that watches the contract's events.</li>
            <li><b>Demo only:</b> the fingerprint key is published. In production it is kept in a vault and never leaves it.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
