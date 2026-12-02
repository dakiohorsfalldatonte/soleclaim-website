import { Link } from "react-router-dom";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { Cite, SourcesSection, numberer } from "../components/Sources";
import { howSources } from "../content/sources";
import { contractAddress, explorer, shortHex } from "../lib/chain";
import { VERIFIED_SOURCE } from "../config";

const trustSources = howSources.filter((s) => ["edpb", "ico", "rfc9497", "ethbeat"].includes(s.id));
const n = numberer(trustSources);

const commitments = [
  {
    title: "The contract can't be changed, not even by us",
    body: "No upgrade function and no delete function. If a bug is found, a fixed version is deployed alongside and also checks the old register, so no pledge is lost.",
  },
  {
    title: "Anyone can verify the register",
    body: "The source code is published and independently verified: an exact match on Sourcify, and verified on Blockscout. The whole history is readable by anyone with a free call. No single party can rewrite it without a public trace.",
  },
  {
    title: "Lenders' data stays with lenders",
    body: "Only keyed fingerprints and coded member IDs go on the chain. Never names, addresses or loan amounts.",
  },
  {
    title: "Independent checks before real money",
    body: "An independent smart-contract audit and a public bug bounty before launch on Base, paid for from the seed round. Until then, this is a testnet demonstration.",
  },
  {
    title: "We promise one thing, and keep it",
    body: "A registered charge can't be pledged twice without the first lender's consent. We don't judge loans or borrowers, so our liability is clear. It is backed by a liability cap and insurance.",
  },
];

const controls = [
  ["Membership checks", "Registered company; FCA-authorised or FCA-registered (Annex 1); our own checks on directors, owners, sanctions and FCA warnings; proof of real lending; a signed rulebook."],
  ["Borrower consent", "Every pledge carries the borrower's own signature, made on its own device. Each signature works once and expires."],
  ["Two-person releases", "Releasing a pledge needs two approvers inside the lender. Nothing expires automatically and there is no delete."],
  ["Rate-limited key service", "Fingerprints can only be made for real, borrower-signed deals, and requests are limited and logged."],
  ["Emergency pause", "Stops new registrations only, never existing records or releases, and switches itself off after 14 days."],
  ["Recorded attempts", "A blocked double pledge is kept as permanent evidence, with the borrower's signature, for the lenders and the courts."],
];

export default function Trust() {
  return (
    <>
      <PageHeader eyebrow="Trust & security" title="What we do, what we don't, and our honest limits">
        A register asks for trust, so it should be easy to check. Here are the commitments we can stand behind, the controls
        around them, and the limits we design for.
      </PageHeader>

      <section className="section band-light" aria-labelledby="commit-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Five commitments</span>
            <h2 id="commit-h" className="h2">What you can hold us to</h2>
          </div>
          <ol className="commitments">
            {commitments.map((c, i) => (
              <li key={c.title}>
                <span className="step-num">{i + 1}</span>
                <div>
                  <h3>{c.title}</h3>
                  <p>{c.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="table-note">
            Contract on Sepolia:{" "}
            {contractAddress && explorer.address(contractAddress) ? (
              <a href={explorer.address(contractAddress)} target="_blank" rel="noreferrer" className="mono">
                {shortHex(contractAddress)} ↗
              </a>
            ) : (
              <span>awaiting deployment</span>
            )}
            {VERIFIED_SOURCE && (
              <>
                {" "}· Verified source:{" "}
                <a href={VERIFIED_SOURCE.etherscan} target="_blank" rel="noreferrer">Etherscan ↗</a>{" "}·{" "}
                <a href={VERIFIED_SOURCE.sourcify} target="_blank" rel="noreferrer">Sourcify ↗</a>{" "}·{" "}
                <a href={VERIFIED_SOURCE.blockscout} target="_blank" rel="noreferrer">Blockscout ↗</a>
              </>
            )}
            . <Link to="/how-it-works">Read the method and the contract rules</Link>.
          </p>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="controls-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Controls</span>
            <h2 id="controls-h" className="h2">How the register is protected</h2>
          </div>
          <div className="limits controls">
            {controls.map(([t, b]) => (
              <div key={t} className="glass limit">
                <h3>{t}</h3>
                <p>{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section band-light" aria-labelledby="privacy-h">
        <div className="container split">
          <div className="section-head">
            <span className="eyebrow">Privacy and UK GDPR</span>
            <h2 id="privacy-h" className="h2">Fingerprints are still personal data, so we treat them that way</h2>
          </div>
          <div className="reasons one-col">
            <p>
              <b>Why it matters.</b> European regulators treat keyed or salted hashes as personal data for anyone who can
              re-identify them<Cite n={n("edpb")} /><Cite n={n("ico")} />. We hold the key, so for us they are.
            </p>
            <p>
              <b>What we do.</b> A data protection impact assessment before launch; legitimate interests (fraud prevention) as
              the legal basis; company borrowers first; yearly key versions destroyed after the retention period, so old
              fingerprints can no longer be linked to anything.
            </p>
            <p>
              <b>Later.</b> The key is split 2-of-3 across independent operators, so no single party holds it and the service
              never sees the title it fingerprints<Cite n={n("rfc9497")} />.
            </p>
          </div>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="limits-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Honest limits</span>
            <h2 id="limits-h" className="h2">What we can't promise, and what we do about it</h2>
          </div>
          <div className="table-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Limit</th>
                  <th scope="col">What it means</th>
                  <th scope="col">Our response</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Only members are protected</th>
                  <td>A clean check means "no registered pledge", not "no pledge anywhere".</td>
                  <td>Free Community plan for small lenders; start where lenders share a borrower; registration as a loan condition; 60-day backfill for new members.</td>
                </tr>
                <tr>
                  <th scope="row">Fake assets</th>
                  <td>A loan that never existed can still be registered once.</td>
                  <td>Outside our scope by design. Lenders verify loans; we guarantee none is pledged twice.</td>
                </tr>
                <tr>
                  <th scope="row">Base is run by Coinbase</th>
                  <td>Coinbase orders transactions, and Base's own contracts can be upgraded by a Coinbase multisig plus an 8-of-11 Security Council<Cite n={n("ethbeat")} />.</td>
                  <td>Anyone can force a transaction in through Ethereum within about 12 hours. Every record settles on Ethereum and leaves a public trace.</td>
                </tr>
                <tr>
                  <th scope="row">Legal status</th>
                  <td>A record on SoleClaim is evidence, not a legal charge.</td>
                  <td>Lenders keep their Land Registry and Companies House filings. Legal opinions are part of the use of funds.</td>
                </tr>
                <tr>
                  <th scope="row">Regulation</th>
                  <td>Our reasoned view is that SoleClaim needs no FCA authorisation: we don't lend, hold client money or issue a coin.</td>
                  <td>To be confirmed by a legal opinion before launch.</td>
                </tr>
                <tr>
                  <th scope="row">Smart-contract bugs</th>
                  <td>Code can have mistakes.</td>
                  <td>Tested code, an independent audit and a bug bounty before launch; a fixed version deploys alongside the old one.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section band-light" aria-labelledby="certs-h">
        <div className="container split">
          <div className="section-head">
            <span className="eyebrow">Certifications</span>
            <h2 id="certs-h" className="h2">We hold none yet, and we won't pretend otherwise</h2>
          </div>
          <div className="reasons one-col">
            <p><b>Before launch:</b> independent smart-contract audit, public bug bounty, data protection impact assessment, legal opinions on status and regulation.</p>
            <p><b>This demo:</b> runs on the Sepolia test network with fictional companies. Its lender wallets hold test ETH only, and their keys are kept as server secrets that no visitor can see.</p>
            <p><b>AI use:</b> this site and our pitch materials were prepared with AI assistance (Claude, Anthropic), declared in our assignment's AI use statement. Every decision on the venture, scope and prices is the team's.</p>
          </div>
        </div>
      </section>

      <SourcesSection sources={trustSources} />
    </>
  );
}
