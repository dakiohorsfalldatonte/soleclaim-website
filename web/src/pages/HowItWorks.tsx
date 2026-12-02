import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { Cite, SourcesSection, numberer } from "../components/Sources";
import { howSources } from "../content/sources";
import { chargeMessage, keyedFingerprint, normaliseTitle } from "../lib/fingerprint";

const n = numberer(howSources);
const enc = new TextEncoder();

async function plainSha256(message: string) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(message));
  return "0x" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The same charge with the last digit of the title changed by one. */
function oneCharOff(title: string) {
  const t = normaliseTitle(title);
  const last = t.at(-1) ?? "0";
  const next = /\d/.test(last) ? String((Number(last) + 1) % 10) : last === "Z" ? "A" : String.fromCharCode(last.charCodeAt(0) + 1);
  return t.slice(0, -1) + next;
}

function HashDiff({ a, b }: { a: string; b: string }) {
  return (
    <span className="hash-line">
      {[...b].map((ch, i) => (
        <span key={i} className={i < 2 ? undefined : ch === a[i] ? "same" : "diff"}>
          {ch}
        </span>
      ))}
    </span>
  );
}

function FingerprintTool() {
  const [title, setTitle] = useState("TGL 482193");
  const [date, setDate] = useState("2026-03-03");
  const [out, setOut] = useState<{ msg: string; keyed: string; altMsg: string; altKeyed: string; plain: string } | null>(null);

  useEffect(() => {
    let alive = true;
    const msg = chargeMessage(title, date);
    const altMsg = chargeMessage(oneCharOff(title), date);
    Promise.all([keyedFingerprint(msg), keyedFingerprint(altMsg), plainSha256(msg)])
      .then(([keyed, altKeyed, plain]) => alive && setOut({ msg, keyed, altMsg, altKeyed, plain }))
      .catch(() => alive && setOut(null));
    return () => {
      alive = false;
    };
  }, [title, date]);

  const changed = out ? [...out.altKeyed.slice(2)].filter((c, i) => c !== out.keyed[i + 2]).length : 0;

  return (
    <div className="glass tool">
      <div className="field-row">
        <label>
          <span>Land Registry title (try your own fictional one)</span>
          <input id="how-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>Date of the registered charge</span>
          <input id="how-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {out && (
        <div className="hash-compare" aria-live="polite">
          <div>
            <span className="hash-label">What is fingerprinted</span>
            <span className="hash-line">{out.msg}</span>
          </div>
          <div>
            <span className="hash-label">Keyed fingerprint · this goes on the chain</span>
            <span className="hash-line">{out.keyed}</span>
          </div>
          <div>
            <span className="hash-label">Same charge, one character different ({out.altMsg.split("|")[1]})</span>
            <HashDiff a={out.keyed} b={out.altKeyed} />
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              {changed} of 64 characters changed. Similar loans get unrelated fingerprints, so a fingerprint gives nothing away.
            </span>
          </div>
          <div>
            <span className="hash-label">Plain hash, no key · why we don't use one</span>
            <span className="hash-line">{out.plain}</span>
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              Anyone could rebuild this by trying every title number and date. The keyed version can't be rebuilt without
              SoleClaim's key.
            </span>
          </div>
        </div>
      )}
      <p className="muted" style={{ fontSize: "0.8rem" }}>
        Computed in your browser with the published demo key. Nothing you type here is sent anywhere.
      </p>
    </div>
  );
}

type Cell = { v: "y" | "n" | "p"; t: string };
const whoSees: { item: string; cells: Cell[] }[] = [
  {
    item: "Borrower's name, property address, loan amount",
    cells: [{ v: "y", t: "Yes" }, { v: "n", t: "Never" }, { v: "n", t: "Never" }, { v: "n", t: "Never" }],
  },
  {
    item: "Title number and charge date",
    cells: [{ v: "y", t: "Yes" }, { v: "p", t: "Version 1: to make the fingerprint. Version 2: no" }, { v: "n", t: "Never" }, { v: "n", t: "Never" }],
  },
  {
    item: "Keyed fingerprint",
    cells: [{ v: "y", t: "Yes" }, { v: "y", t: "Yes" }, { v: "y", t: "Yes, public" }, { v: "p", t: "Can see it, can't reverse it" }],
  },
  {
    item: "Which lender holds a pledge",
    cells: [{ v: "y", t: "Its own" }, { v: "y", t: "Yes" }, { v: "p", t: "Coded member ID only" }, { v: "p", t: "\"Pledged elsewhere\"; who, only if both agree" }],
  },
  {
    item: "Borrower's consent signature",
    cells: [{ v: "y", t: "Yes" }, { v: "y", t: "Yes" }, { v: "y", t: "Yes, as evidence" }, { v: "n", t: "No" }],
  },
];

export default function HowItWorks() {
  return (
    <>
      <PageHeader eyebrow="How the check works" title="The method, in full">
        What goes in, what goes on the chain, what never leaves the lender, and who can see what. No competitor publishes
        this. We think a register you're asked to trust should show its working.
      </PageHeader>

      {/* ---------- 1. Fingerprint ---------- */}
      <section className="section band-light" aria-labelledby="fp-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">1 · The fingerprint</span>
            <h2 id="fp-h" className="h2">We fingerprint the registered charge, not the property</h2>
            <p className="lede">
              Every UK property charge has a Land Registry title number and a registration date. Together they identify one
              charge, so they are what we fingerprint.
            </p>
          </div>
          <div className="io">
            <div className="io-box">
              <h3>In the lender's own system</h3>
              <ul>
                <li>Title number, e.g. <span className="mono">TGL 482193</span></li>
                <li>Date the charge was registered</li>
                <li>Normalised: upper case, no spaces, fixed date format</li>
              </ul>
            </div>
            <div className="io-arrow"><span aria-hidden>→</span>keyed hash<br />(HMAC-SHA256)</div>
            <div className="io-box">
              <h3>What leaves</h3>
              <ul>
                <li>A 64-character fingerprint, plus a key version</li>
                <li>Never names, addresses or amounts</li>
                <li>A second, title-only fingerprint that warns about other charges on the same title, without blocking</li>
              </ul>
            </div>
          </div>
          <div className="reasons" style={{ marginTop: 28 }}>
            <p><b>Why title and date, not title alone?</b> A genuine second mortgage has its own charge date, so it gets its own fingerprint and goes through. The title-only fingerprint just warns that another charge exists.</p>
            <p><b>Why it survives a sister company?</b> Moving a charge to a related company (a TR4 transfer) changes the chargee, but not the title or the charge date. The fingerprint stays the same, so the second pledge is still blocked.</p>
            <p><b>Why keyed?</b> A plain hash of a title could be rebuilt by trying every title number. A keyed hash can only be made with SoleClaim's key, which only works for real, borrower-signed deals and is rate-limited.</p>
          </div>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="tool-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Try it</span>
            <h2 id="tool-h" className="h2">Change one character, change the whole fingerprint</h2>
          </div>
          <FingerprintTool />
        </div>
      </section>

      {/* ---------- 2. Who sees what ---------- */}
      <section className="section band-light who-sees" aria-labelledby="who-sees-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">2 · Privacy</span>
            <h2 id="who-sees-h" className="h2">Who sees what</h2>
          </div>
          <div className="table-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Information</th>
                  <th scope="col">Lender's own system</th>
                  <th scope="col">SoleClaim key service</th>
                  <th scope="col">Public blockchain</th>
                  <th scope="col">Other lenders</th>
                </tr>
              </thead>
              <tbody>
                {whoSees.map((r) => (
                  <tr key={r.item}>
                    <th scope="row">{r.item}</th>
                    {r.cells.map((c, i) => (
                      <td key={i}>
                        <span className={`yn ${c.v}`}>{c.t}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-note">
            Keyed fingerprints still count as personal data for whoever holds the key<Cite n={n("edpb")} /><Cite n={n("ico")} />. So
            we run a data protection impact assessment, rely on legitimate interests (fraud prevention), start with company
            borrowers, and destroy each yearly key version after the retention period. In version 2 the key is split 2-of-3
            across independent operators, so no single party holds it and the service never sees the title<Cite n={n("rfc9497")} />.
          </p>
        </div>
      </section>

      {/* ---------- 3. The contract ---------- */}
      <section className="section band-dark" aria-labelledby="contract-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">3 · The smart contract</span>
            <h2 id="contract-h" className="h2">Three checks, one rule</h2>
          </div>
          <div className="code-split">
            <ol className="rules">
              <li><span className="step-num">1</span><p><b>Is the caller an approved lender?</b> Only members who passed the membership checks can register.</p></li>
              <li><span className="step-num">2</span><p><b>Did the borrower sign this exact pledge?</b> The borrower signs on its own device (EIP-712). Each signature works once and expires.</p></li>
              <li><span className="step-num">3</span><p><b>Is the fingerprint unused?</b> If yes, the pledge is sealed to that lender.</p></li>
              <li><span className="step-num">✕</span><p><b>If not, nothing is sealed, and the attempt is recorded.</b> A rejected transaction would leave no trace, so the contract writes a permanent <span className="mono">DoublePledgeAttempt</span> record carrying the borrower's signature, and both lenders are alerted.</p></li>
              <li><span className="step-num">↺</span><p><b>Release only by fixed, recorded routes:</b> the holding lender; a borrower request with a 10-day objection window; or refinancing to a new lender in one step. Nothing expires automatically.</p></li>
              <li><span className="step-num">⚿</span><p><b>No delete function, no upgrade function.</b> The contract can't be changed, not even by us. Fixes ship as a new audited version that also checks the old register. An emergency pause stops new registrations only, and lapses after 14 days.</p></li>
            </ol>
            <pre className="code" aria-label="Simplified Solidity of registerPledge">
<span className="k">function</span> registerPledge(bytes32 fp, bytes32 softFp,{"\n"}
{"    "}address borrower, uint256 deadline, bytes sig){"\n"}
{"    "}<span className="k">external returns</span> (bool isSealed){"\n"}
{"{"}{"\n"}
{"  "}<span className="c">// 1. approved lender?</span>{"\n"}
{"  "}<span className="k">if</span> (!approvedLender[msg.sender]) <span className="k">revert</span> <span className="s">NotAMember</span>();{"\n"}
{"  "}<span className="c">// 2. borrower signed this exact pledge?</span>{"\n"}
{"  "}_useConsent(fp, msg.sender, borrower, deadline, sig);{"\n"}
{"\n"}
{"  "}<span className="c">// 3. fingerprint unused?</span>{"\n"}
{"  "}<span className="k">if</span> (pledges[fp].lender != address(0)) {"{"}{"\n"}
{"    "}<span className="c">// not sealed: keep the evidence</span>{"\n"}
{"    "}<span className="k">emit</span> <span className="e">DoublePledgeAttempt</span>(fp, holder, msg.sender,{"\n"}
{"                             "}borrower, sig);{"\n"}
{"    "}<span className="k">return false</span>;{"\n"}
{"  "}{"}"}{"\n"}
{"  "}_seal(fp, softFp, msg.sender, borrower);{"\n"}
{"  "}<span className="k">emit</span> <span className="ok">Pledged</span>(...);{"\n"}
{"  "}<span className="k">return true</span>;{"\n"}
{"}"}{"\n"}
<span className="c">// No delete function. No upgrade function.</span>
            </pre>
          </div>
          <div className="cta-row" style={{ marginTop: 28 }}>
            <Link to="/demo" className="btn btn-primary">Run it on the test network <span className="arrow" aria-hidden>→</span></Link>
          </div>
        </div>
      </section>

      {/* ---------- 4. Around the contract ---------- */}
      <section className="section band-light" aria-labelledby="around-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">4 · Around the contract</span>
            <h2 id="around-h" className="h2">Lenders watch each other's backs, without looking over each other's backs</h2>
          </div>
          <div className="reasons">
            <p><b>Watch alerts.</b> When someone checks an asset you hold a pledge on, you're told, so a borrower shopping the same loan around shows up early.</p>
            <p><b>Verify with lender.</b> A yes/no question passed between the two lenders: "do you consent to this loan being used again?" Both identities stay hidden until both agree to connect.</p>
            <p><b>Consent means a signature.</b> Only the holding lender's digital signature counts. A phone call or an email doesn't. Our only advice: if the holding lender doesn't respond, don't lend.</p>
          </div>
        </div>
      </section>

      {/* ---------- 5. Covered / not covered ---------- */}
      <section className="section band-light" aria-labelledby="cover-h" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">5 · Scope</span>
            <h2 id="cover-h" className="h2">We are the register, not the auditor</h2>
            <p className="lede">We promise one thing and keep it: a registered charge can't be pledged twice without the first lender's consent.</p>
          </div>
          <div className="cover">
            <div className="yes">
              <h3>✓ Covered</h3>
              <ul>
                <li>The same loan pledged twice to member lenders</li>
                <li>A loan moved to a sister company</li>
                <li>A hidden second first-ranking pledge</li>
                <li>An alert when your pledged asset is checked</li>
                <li>Confidential yes/no between lenders</li>
                <li>Safe release and refinancing</li>
                <li>Signed reports for auditors, buyers and issuers</li>
                <li>Permanent evidence of attempts</li>
              </ul>
            </div>
            <div className="no">
              <h3>✕ Not covered, by design</h3>
              <ul>
                <li>Fake loans, properties or borrowers: lenders check those (KYC, Land Registry searches)</li>
                <li>Pledges to lenders who never joined: a clean check means "no registered pledge", not "no pledge anywhere"</li>
                <li>Deciding whether to lend</li>
                <li>Holding or moving money</li>
                <li>Replacing Land Registry or Companies House filings: the record is evidence alongside them</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 6. Chain and limits ---------- */}
      <section className="section band-dark" aria-labelledby="limits-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">6 · The chain, and its honest limits</span>
            <h2 id="limits-h" className="h2">A public Ethereum Layer 2. Anyone reads, approved lenders write.</h2>
            <p className="lede">
              In production SoleClaim runs on Base, an Ethereum Layer 2, for under one cent per registration<Cite n={n("l2fee")} />.
              This demo runs on Sepolia, Ethereum's public test network.
            </p>
          </div>
          <div className="limits">
            <div className="glass limit">
              <h3>Who orders transactions</h3>
              <p>Coinbase runs Base's sequencer<Cite n={n("baseorder")} />. If it ever refused a transaction, anyone can force one in through Ethereum within about 12 hours<Cite n={n("ethbeat")} />.</p>
            </div>
            <div className="glass limit">
              <h3>Who can change Base</h3>
              <p>Base's own contracts can be upgraded by a Coinbase multisig plus an 8-of-11 Security Council<Cite n={n("ethbeat")} />. So we say "no single party can rewrite the record without a public trace", not "nobody owns it".</p>
            </div>
            <div className="glass limit">
              <h3>Why records stick</h3>
              <p>Records settle on Ethereum. Reversing a finalised Ethereum block would mean destroying at least a third of all staked ETH, worth billions.</p>
            </div>
            <div className="glass limit">
              <h3>What comes later</h3>
              <div className="roadmap">
                <span className="pill info">Locked lien tokens (ERC-721 / ERC-5192)</span>
                <span className="pill info">Split-key fingerprint service</span>
                <span className="pill info">USDC for on-chain lending pools</span>
                <span className="pill info">AI pattern alerts; humans decide</span>
              </div>
              <p>Version 1 has no coin of its own. Fees are in pounds, and SoleClaim pays the blockchain fees.</p>
            </div>
          </div>
        </div>
      </section>

      <SourcesSection sources={howSources} note="Course links: double spending (Week 1), hashing and signatures (Weeks 2–3), consensus and the Scrooge problem (Weeks 4 and 6), smart contracts (Week 7)." />
    </>
  );
}
