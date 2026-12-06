import { Link } from "react-router-dom";
import { LiveStrip } from "../components/LiveStrip";
import { Cite, SourcesSection } from "../components/Sources";
import { EquityCheck, Icon, PledgeSim, PrivacyLens, SAMPLE, useFingerprint } from "../components/Explainers";
import { homeSources, sourceNumber as n } from "../content/sources";
import "../styles/explainers.css";

type Mark = "y" | "n" | "p";
const compareCols = ["Sees pledges at other lenders", "Lenders' data stays private", "No single party can rewrite it", "Anyone can verify"];
const compareRows: { who: string; keeper: string; marks: Mark[]; us?: boolean }[] = [
  { who: "Each lender's own checks", keeper: "Each lender, alone", marks: ["n", "y", "p", "n"] },
  { who: "Central database", keeper: "One vendor", marks: ["p", "n", "n", "n"] },
  { who: "Bank consortium chain", keeper: "A club of banks", marks: ["p", "p", "p", "n"] },
  { who: "SoleClaim", keeper: "A public Ethereum Layer 2", marks: ["y", "y", "y", "y"], us: true },
];
const markLabel = { y: "Yes", n: "No", p: "Partly" };

export default function Home() {
  const fp = useFingerprint();

  return (
    <>
      {/* ---------- Hero: the idea, and a way to try it at once ---------- */}
      <section className="hero band-dark">
        <div className="aurora" aria-hidden />
        <div className="container">
          <div className="hero-grid">
            <div className="hero-copy">
              <span className="eyebrow">A shared pledge register for private credit</span>
              <h1>
                One asset.
                <br />
                <span className="claim">One claim.</span>
              </h1>
              <p className="lede">
                Borrowers can pledge the same asset to two lenders, and neither can see it. SoleClaim is a neutral register on a public
                blockchain that lets each asset be pledged only once.
              </p>
              <div className="cta-row">
                <Link to="/borrow?guide=1" className="btn btn-primary">
                  Try it yourself <span className="arrow" aria-hidden>→</span>
                </Link>
                <Link to="/how-it-works" className="btn btn-ghost">
                  How it works
                </Link>
              </div>
              <Link to="/?tour=1" className="tour-start">
                <span className="tour-start-icon" aria-hidden>
                  ▶
                </span>
                Take the website tour (2 min)
              </Link>
              <p className="hero-note">Running live on the Sepolia test network. Fictional companies, no real money.</p>
            </div>
            <PledgeSim />
          </div>
          <div style={{ marginTop: "clamp(36px, 5vw, 56px)" }}>
            <LiveStrip />
          </div>
        </div>
      </section>

      {/* ---------- The 60-second story (the animation from our pitch) ---------- */}
      <section className="section band-dark video-band" aria-labelledby="video-h">
        <div className="container">
          <div className="section-head center reveal">
            <span className="eyebrow">SoleClaim in 60 seconds</span>
            <h2 id="video-h" className="h2">One asset. Two lenders. One shared register.</h2>
          </div>
          <div className="video-frame reveal">
            <video controls playsInline preload="metadata" poster="/media/soleclaim-60s-poster.jpg">
              <source src="/media/soleclaim-60s.mp4" type="video/mp4" />
              Your browser can't play this video. <a href="/media/soleclaim-60s.mp4">Download it</a> instead.
            </video>
          </div>
          <p className="video-note">Sound on. Animation made by Group 5 with Higgsfield AI.</p>
        </div>
      </section>

      {/* ---------- The problem ---------- */}
      <section className="section band-light" aria-labelledby="problem-h">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow">The problem</span>
            <h2 id="problem-h" className="h2">Double pledging has already cost lenders billions</h2>
            <p className="lede">Each lender checks its collateral alone, so nobody sees the same asset pledged twice until the money is gone.</p>
          </div>
          <div className="cases reveal">
            <article className="case">
              <span className="where">Tricolor · US car loans · 2025</span>
              <span className="big">$2.2bn</span>
              <p>
                of collateral pledged against about $1.4bn of real assets. JPMorgan lost $170m, Barclays £110m.<Cite n={n("tricolor")} />
              </p>
            </article>
            <article className="case">
              <span className="where">First Brands · US receivables · 2025</span>
              <span className="big">$2.3bn</span>
              <p>
                of factoring liabilities. Funders were sent falsified invoice data and never saw the invoices.<Cite n={n("firstbrands")} />
              </p>
            </article>
            <article className="case">
              <span className="where">MFS · UK property lender · 2026</span>
              <span className="big">£1.3bn+</span>
              <p>
                shortfall claimed by creditors, amid evidence of double pledging. Barclays booked £228m.<Cite n={n("mfs")} />
              </p>
            </article>
          </div>
          <p className="callout reveal">
            <strong>The root cause is the same every time:</strong> nobody can see what a borrower has already pledged elsewhere. It is
            the double-spending problem that blockchains were built to solve, applied to lending.
          </p>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="section band-dark" aria-labelledby="how-h">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow">How it works</span>
            <h2 id="how-h" className="h2">Three steps. The loan data never leaves the lender.</h2>
          </div>
          <ol className="flow reveal">
            <li>
              <span className="flow-num">1</span>
              <h3>Fingerprint</h3>
              <p>The lender turns the registered charge (Land Registry title + charge date) into a keyed fingerprint, inside its own system.</p>
              <div className="fp-sample" aria-label="Sample fingerprint">
                <span className="muted">
                  {SAMPLE.title} · {SAMPLE.date} →
                </span>
                <br />
                {fp || "computing…"}
              </div>
            </li>
            <li>
              <span className="flow-num">2</span>
              <h3>Register</h3>
              <p>The borrower approves the pledge on their own phone. The contract seals the fingerprint to that lender.</p>
              <span className="pill ok" style={{ justifySelf: "start" }}>
                <span className="dot" /> Sealed to Northgate
              </span>
            </li>
            <li>
              <span className="flow-num">3</span>
              <h3>Enforce</h3>
              <p>Any second pledge of the same fingerprint is refused, recorded publicly, and both lenders are alerted.</p>
              <span className="pill bad" style={{ justifySelf: "start" }}>
                <span className="dot" /> Blocked · attempt recorded
              </span>
            </li>
          </ol>
          <div className="cta-row reveal" style={{ marginTop: 36 }}>
            <Link to="/demo" className="btn btn-primary">
              Watch it run on Sepolia <span className="arrow" aria-hidden>→</span>
            </Link>
            <Link to="/how-it-works" className="btn btn-ghost">
              The method in full
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Core features ---------- */}
      <section className="section band-light" aria-labelledby="trust-h">
        <div className="container">
          <div className="section-head center reveal">
            <span className="eyebrow">Built for trust</span>
            <h2 id="trust-h" className="h2">Transparent where it matters. Private where it counts.</h2>
          </div>

          <div className="spot reveal">
            <div className="spot-copy">
              <span className="feature-icon">{Icon.lock}</span>
              <h3>Only a fingerprint goes on the chain</h3>
              <p>
                Rival lenders share one register without sharing their books. Switch the view to see exactly what a stranger can read.
              </p>
              <ul className="ticks">
                <li>No names, addresses or amounts on-chain</li>
                <li>A keyed fingerprint can't be reversed or guessed</li>
                <li>Every pledge carries the borrower's own signature</li>
              </ul>
            </div>
            <div className="stage">
              <PrivacyLens />
            </div>
          </div>

          <div className="spot flip reveal">
            <div className="spot-copy">
              <span className="feature-icon">{Icon.scale}</span>
              <h3>Second loans, checked automatically</h3>
              <p>
                A borrower can still borrow against the equity left. The lenders' systems compare their figures and only lend what fits,
                so nobody lends against value that's already gone.
              </p>
              <ul className="ticks">
                <li>Uses the lower of the two valuations</li>
                <li>Counts every loan still on the property</li>
                <li>A repaid loan frees its equity again</li>
              </ul>
            </div>
            <div className="stage">
              <EquityCheck />
            </div>
          </div>

          <div className="features reveal" style={{ marginTop: "clamp(64px, 8vw, 104px)" }}>
            <div className="feature">
              <span className="icon">{Icon.pen}</span>
              <h3>The borrower holds the key</h3>
              <p>Nothing is pledged without a signature from the borrower's own device, so nobody can pledge on their behalf.</p>
            </div>
            <Link to="/trust" className="feature">
              <span className="icon">{Icon.shield}</span>
              <h3>Open to inspection</h3>
              <p>The contract's source code is verified on Etherscan, and anyone can read every record on the register.</p>
              <span className="go">Trust &amp; security →</span>
            </Link>
            <div className="feature">
              <span className="icon">{Icon.coin}</span>
              <h3>Under a penny a check</h3>
              <p>
                On an Ethereum Layer 2, each registration costs less than 1p in fees.<Cite n={n("l2fees")} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Why a blockchain ---------- */}
      <section className="section band-dark" aria-labelledby="why-h">
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow">Why a blockchain</span>
            <h2 id="why-h" className="h2">Four ways to keep the record. Only one works across rival lenders.</h2>
          </div>
          <div className="table-wrap reveal">
            <table className="compare marks">
              <thead>
                <tr>
                  <th scope="col">Approach</th>
                  {compareCols.map((c) => (
                    <th key={c} scope="col" style={{ textAlign: "center" }}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {compareRows.map((r) => (
                  <tr key={r.who} className={r.us ? "us" : undefined}>
                    <th scope="row">
                      {r.who}
                      <small className="muted" style={{ display: "block", fontWeight: 400 }}>
                        {r.keeper}
                      </small>
                    </th>
                    {r.marks.map((m, i) => (
                      <td key={i} className="c" data-label={compareCols[i]}>
                        <span className={`mark-${m}`} title={markLabel[m]}>
                          {m === "y" ? "✓" : m === "n" ? "✕" : "–"}
                        </span>
                        <span className="visually-hidden">{markLabel[m]}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-note">
            Our own comparison. Bank consortium chains such as we.trade, TradeLens, Marco Polo and Contour closed in 2022–23.
            <Cite n={n("consortia")} />
          </p>
        </div>
      </section>

      {/* ---------- Call to action ---------- */}
      <section className="section band-light">
        <div className="container">
          <div className="cta-panel reveal">
            <h2>Lenders watch each other's backs, without looking over each other's backs.</h2>
            <p>Pledge a made-up property, then try to pledge it again.</p>
            <div className="cta-row" style={{ justifyContent: "center" }}>
              <Link to="/borrow?guide=1" className="btn btn-primary">
                Try it yourself <span className="arrow" aria-hidden>→</span>
              </Link>
              <Link to="/register" className="btn btn-ghost">
                Browse the public register
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SourcesSection sources={homeSources} note="All cases are alleged. Figures checked against their sources 26 November – 1 December 2026." />
    </>
  );
}
