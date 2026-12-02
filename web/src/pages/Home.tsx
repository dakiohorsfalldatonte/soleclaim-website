import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mark } from "../components/Mark";
import { LiveCard } from "../components/LiveCard";
import { Cite, SourceList } from "../components/Sources";
import { homeSources, sourceNumber as n } from "../content/sources";
import { chargeMessage, keyedFingerprint } from "../lib/fingerprint";

const SAMPLE_TITLE = "TGL 482193";
const SAMPLE_DATE = "2026-03-03";

type YN = { v: "y" | "n" | "p"; label: string; note?: string };
const compareRows: { who: string; keeper: string; cells: YN[]; us?: boolean }[] = [
  {
    who: "Each lender's own checks",
    keeper: "Each lender, alone",
    cells: [
      { v: "n", label: "No", note: "Blind to other lenders" },
      { v: "y", label: "Yes" },
      { v: "p", label: "n/a" },
      { v: "n", label: "No" },
    ],
  },
  {
    who: "Central database",
    keeper: "One vendor",
    cells: [
      { v: "p", label: "Its own clients only" },
      { v: "n", label: "No", note: "The vendor sees every book" },
      { v: "n", label: "No", note: "The operator can change records" },
      { v: "n", label: "No" },
    ],
  },
  {
    who: "Bank consortium chain",
    keeper: "A club of banks",
    cells: [
      { v: "p", label: "Members only" },
      { v: "p", label: "Partly" },
      { v: "p", label: "The members can" },
      { v: "n", label: "No", note: "we.trade, TradeLens, Marco Polo and Contour closed 2022–23" },
    ],
  },
  {
    who: "SoleClaim",
    keeper: "A public Ethereum Layer 2",
    us: true,
    cells: [
      { v: "y", label: "Yes", note: "Across every member lender and vendor" },
      { v: "y", label: "Yes", note: "Only keyed fingerprints are shared" },
      { v: "y", label: "Yes", note: "Every change leaves a public trace" },
      { v: "y", label: "Yes", note: "Anyone can read the register" },
    ],
  },
];

const faqs = [
  {
    q: "Why a blockchain, and not a database?",
    a: "A database needs an owner who sees every lender's data and could change the records. SoleClaim's users are competing lenders with no shared body they all trust. A public chain gives one record that no single party can rewrite without a public trace, and other smart contracts, such as on-chain lending pools, can read it without asking anyone.",
  },
  {
    q: "Can a rival lender see my loan book?",
    a: "No. Only keyed fingerprints go on the chain, never names, addresses or amounts. A fingerprint can only be made through SoleClaim's key service, which works only for real, borrower-signed deals and is rate-limited.",
  },
  {
    q: "Does SoleClaim check that a loan or property is real?",
    a: "No, by design. Lenders still do their own checks (KYC, Land Registry searches). SoleClaim guarantees one thing: a registered charge can't be pledged twice without the first lender's consent.",
  },
  {
    q: "What if the borrower moves the loan to a sister company?",
    a: "The fingerprint uses the Land Registry title and the charge date, and neither changes when a charge is transferred. The second pledge is blocked just the same. Borrowers also declare their whole group of companies when they join.",
  },
  {
    q: "Is this live with real lenders?",
    a: "Not yet. This site is a demonstration on the Sepolia test network with fictional companies and no real money. Testing with three design-partner lenders is our month-6 milestone.",
  },
];

function useSampleFingerprint() {
  const [fp, setFp] = useState<string>("computing…");
  useEffect(() => {
    keyedFingerprint(chargeMessage(SAMPLE_TITLE, SAMPLE_DATE))
      .then(setFp)
      .catch(() => setFp("(your browser blocked the demo hash)"));
  }, []);
  return fp;
}

export default function Home() {
  const fp = useSampleFingerprint();

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero band-dark">
        <div className="container hero-grid">
          <div className="hero-copy">
            <Mark size={84} animated />
            <span className="eyebrow">Shared pledge register for private credit</span>
            <h1>
              One asset.<br />
              <span className="claim">One claim.</span>
            </h1>
            <p className="lede">
              Lenders can't see when a borrower pledges the same asset twice. SoleClaim is a neutral register on a public
              blockchain that gives every asset one claim.
            </p>
            <div className="cta-row">
              <Link to="/demo" className="btn btn-primary">
                See a double pledge get blocked <span className="arrow" aria-hidden>→</span>
              </Link>
              <Link to="/how-it-works" className="btn btn-ghost">
                How the check works
              </Link>
            </div>
            <p className="hero-note">Built for UK and European lenders. Running here on the Sepolia testnet.</p>
          </div>
          <LiveCard />
        </div>
      </section>

      {/* ---------- The problem ---------- */}
      <section className="section band-light" aria-labelledby="problem-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">The problem</span>
            <h2 id="problem-h" className="h2">Three questions no lender can answer alone</h2>
          </div>
          <div className="questions">
            <p className="question">Has this loan already been pledged to another lender?</p>
            <p className="question">Would anyone else see it if it had?</p>
            <p className="question">Who finds out before the money moves?</p>
          </div>
          <p className="lede" style={{ marginBottom: 28 }}>
            Today, nobody does. Each lender checks its collateral alone. In three of the largest credit collapses of the
            last two years, the same assets were allegedly pledged to more than one lender.
          </p>
          <div className="cases">
            <article className="case">
              <span className="where">Tricolor · US car loans · Sept 2025</span>
              <span className="big">$2.2bn</span>
              <p>
                of collateral pledged against about $1.4bn of real assets, allegedly double-pledged to several lenders.
                JPMorgan lost $170m and Barclays £110m. Executives indicted Dec 2025.<Cite n={n("tricolor")} />
              </p>
            </article>
            <article className="case">
              <span className="where">First Brands · US receivables · Sept 2025</span>
              <span className="big">$2.3bn</span>
              <p>
                of factoring liabilities. Funders were sent falsified invoice data and typically never saw the invoices.
                One Jefferies fund had $715m exposed.<Cite n={n("firstbrands")} />
              </p>
            </article>
            <article className="case">
              <span className="where">MFS · UK property lender · Feb 2026</span>
              <span className="big">£1.3bn+</span>
              <p>
                shortfall claimed by creditors (first reported at £930m), amid evidence of double pledging. Barclays booked
                £228m. FCA and FRC investigations opened.<Cite n={n("mfs")} />
              </p>
            </article>
          </div>
          <div className="root-cause">
            <p>
              <strong>The root cause is the same every time.</strong> Nobody can see what the borrower has already pledged
              elsewhere. It is the double-spending problem that blockchains were built to solve, applied to lending.
            </p>
            <blockquote>
              "When you see one cockroach, there are probably more."
              <cite>Jamie Dimon, JPMorgan, on Tricolor<Cite n={n("dimon")} /></cite>
            </blockquote>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="section band-dark" aria-labelledby="how-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2 id="how-h" className="h2">Fingerprint. Register. Enforce.</h2>
            <p className="lede">Three steps, and the lender's loan data never leaves its own system.</p>
          </div>
          <ol className="steps" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            <li className="glass step">
              <span className="step-num">1</span>
              <h3 className="h3">Fingerprint</h3>
              <p>
                Inside the lender's own system, the registered charge (Land Registry title + charge date) becomes a keyed
                hash. Names, addresses and amounts never leave.
              </p>
              <div className="fp-sample" aria-label="Sample fingerprint">
                <span className="muted">UKCHARGE|TGL482193|2026-03-03 →</span>
                <br />
                {fp}
              </div>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                Computed in your browser just now, with a published demo key.
              </span>
            </li>
            <li className="glass step">
              <span className="step-num">2</span>
              <h3 className="h3">Register</h3>
              <p>
                The borrower approves the pledge on its own device. The lender submits the fingerprint with that signature,
                and the contract seals it to that lender.
              </p>
              <div className="step-state">
                <span className="pill ok"><span className="dot" /> Sealed to Northgate</span>
              </div>
            </li>
            <li className="glass step">
              <span className="step-num">3</span>
              <h3 className="h3">Enforce</h3>
              <p>
                A second pledge of the same fingerprint is not sealed. It is recorded permanently with the borrower's
                signature, and both lenders are alerted.
              </p>
              <div className="step-state">
                <span className="pill bad"><span className="dot" /> Blocked · attempt recorded</span>
              </div>
            </li>
          </ol>
          <div className="cta-row" style={{ marginTop: 28 }}>
            <Link to="/demo" className="btn btn-primary">
              Run it on Sepolia <span className="arrow" aria-hidden>→</span>
            </Link>
            <Link to="/how-it-works" className="btn btn-ghost">
              Read the method in full
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Why a blockchain ---------- */}
      <section className="section band-light" aria-labelledby="why-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Why a blockchain</span>
            <h2 id="why-h" className="h2">Four ways to keep the record. One works across lenders.</h2>
          </div>
          <div className="table-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Approach</th>
                  <th scope="col">Who keeps the record</th>
                  <th scope="col">Sees pledges at other lenders</th>
                  <th scope="col">Lenders' data stays private</th>
                  <th scope="col">No single party can rewrite it</th>
                  <th scope="col">Anyone can verify</th>
                </tr>
              </thead>
              <tbody>
                {compareRows.map((r) => (
                  <tr key={r.who} className={r.us ? "us" : undefined}>
                    <th scope="row">{r.who}</th>
                    <td>{r.keeper}</td>
                    {r.cells.map((c, i) => (
                      <td key={i}>
                        <span className={`yn ${c.v}`}>
                          {c.v === "y" ? "✓" : c.v === "n" ? "✕" : "–"} {c.label}
                        </span>
                        {c.note && <small className="muted" style={{ display: "block" }}>{c.note}</small>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-note">
            Our own comparison. Consortium closures: <Cite n={n("consortia")} /> Course links: double spending (Week 1),
            hashing and signatures (Weeks 2–3), the Scrooge problem (Week 6).
          </p>
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <section className="section band-dark" aria-labelledby="market-h" style={{ paddingBlock: "clamp(56px,7vw,96px)" }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">The market</span>
            <h2 id="market-h" className="h2">Where the money is, and what it costs to protect</h2>
          </div>
          <div className="stats">
            <div className="stat">
              <b>$1.7tn</b>
              <span>US bank lending to non-bank lenders, early 2026<Cite n={n("bostonfed")} /></span>
            </div>
            <div className="stat">
              <b>€4.2tn</b>
              <span>European asset-based finance, only 13% held by non-banks<Cite n={n("oliverwyman")} /></span>
            </div>
            <div className="stat">
              <b>$14bn</b>
              <span>Private credit already tokenised, H1 2025<Cite n={n("redstone")} /></span>
            </div>
            <div className="stat">
              <b>&lt;1¢</b>
              <span>Blockchain cost per registration on an Ethereum Layer 2<Cite n={n("l2fees")} /></span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Audiences ---------- */}
      <section className="section band-light" aria-labelledby="who-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Who it's for</span>
            <h2 id="who-h" className="h2">One register, four kinds of user</h2>
          </div>
          <div className="audiences">
            <Link to="/pricing" className="audience">
              <span className="who">Lenders</span>
              <p>Check a loan before you fund it, and register what you fund. Yearly plans from free, sized by your book.</p>
              <span className="go">See lender plans →</span>
            </Link>
            <Link to="/how-it-works" className="audience">
              <span className="who">Borrowers</span>
              <p>Always free. You approve each pledge from your own device, so nothing is pledged without your signature.</p>
              <span className="go">How consent works →</span>
            </Link>
            <Link to="/pricing" className="audience">
              <span className="who">Auditors &amp; loan buyers</span>
              <p>Signed check reports for audit files, loan-book purchases and bond pools. Rating agencies use it free.</p>
              <span className="go">See outsider plans →</span>
            </Link>
            <Link to="/investors" className="audience">
              <span className="who">Investors</span>
              <p>Raising a £2.5m seed round to reach 10 paying lenders in 18 months.</p>
              <span className="go">Read the investor summary →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="section band-light" aria-labelledby="faq-h" style={{ paddingTop: 0 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <div className="section-head">
            <span className="eyebrow">Questions</span>
            <h2 id="faq-h" className="h2">What lenders ask first</h2>
          </div>
          <div className="faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="section band-dark" aria-labelledby="cta-h">
        <div className="container cta-band">
          <Mark size={64} />
          <h2 id="cta-h" className="vision">Lenders watch each other's backs, without looking over each other's backs.</h2>
          <div className="cta-row" style={{ justifyContent: "center" }}>
            <Link to="/demo" className="btn btn-primary">
              Try the live demo <span className="arrow" aria-hidden>→</span>
            </Link>
            <Link to="/register" className="btn btn-ghost">
              Browse the public register
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Sources ---------- */}
      <section className="band-dark" aria-labelledby="src-h" style={{ paddingBottom: 48 }}>
        <div className="container">
          <h2 id="src-h" className="eyebrow" style={{ marginBottom: 12 }}>Sources</h2>
          <SourceList sources={homeSources} />
          <p className="muted" style={{ fontSize: "0.8rem", marginTop: 12 }}>
            All cases are alleged. Figures checked against their sources 26 November – 1 December 2026.
          </p>
        </div>
      </section>
    </>
  );
}
