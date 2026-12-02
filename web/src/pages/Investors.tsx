import { Link } from "react-router-dom";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { Cite, SourcesSection, numberer } from "../components/Sources";
import { investorSources } from "../content/sources";

const n = numberer(investorSources);

const funds = [
  { label: "Engineering and security", pct: 45, amount: "£1.125m", note: "Lean team of 3–4, independent audit, bug bounty" },
  { label: "Pilots and go-to-market", pct: 25, amount: "£0.625m", note: "Design partners, shadow trials, first paid pilots" },
  { label: "Compliance and legal", pct: 15, amount: "£0.375m", note: "Legal opinions, data protection impact assessment" },
  { label: "Operations and buffer", pct: 15, amount: "£0.375m", note: "Running costs and contingency" },
];

const milestones = [
  { when: "Month 6", what: "MVP on a test network; 3 design-partner lenders in shadow mode with their old loan tapes" },
  { when: "Month 12", what: "Audited launch on Base; first paid pilots; legal opinions in hand" },
  { when: "Month 18", what: "10 paying lenders, about £0.8m ARR: the Series A trigger" },
  { when: "Year 3", what: "About 40 lenders, about £4m ARR, 80%+ gross margin" },
];

export default function Investors() {
  return (
    <>
      <PageHeader eyebrow="Investors" title="Seed round: £2.5m to reach 10 paying lenders">
        About 20 months of runway to an audited launch, the first paying lenders and a Series A. Use of funds, milestones and
        targets are team plans and assumptions.
      </PageHeader>

      <section className="section band-light" aria-labelledby="ask-h" style={{ paddingBottom: 40 }}>
        <div className="container">
          <h2 id="ask-h" className="visually-hidden">The ask in numbers</h2>
          <div className="stats kpis">
            <div className="stat"><b>£2.5m</b><span>Seed round, about 20 months of runway</span></div>
            <div className="stat"><b>10</b><span>Paying lenders by month 18 (about £0.8m ARR)</span></div>
            <div className="stat"><b>~£4m</b><span>ARR by year 3, about 40 lenders</span></div>
            <div className="stat"><b>80%+</b><span>Target gross margin: blockchain costs are under a cent per record</span></div>
          </div>
        </div>
      </section>

      <section className="section band-light" style={{ paddingTop: 0 }} aria-labelledby="funds-h">
        <div className="container split">
          <div className="section-head">
            <span className="eyebrow">Use of funds</span>
            <h2 id="funds-h" className="h2">Where the £2.5m goes</h2>
            <p className="lede">
              Why £2.5m: about twice a typical UK first seed round, because launch needs an independent audit, legal opinions and
              bank-grade security. It sits within the range of on-chain credit rounds below (our estimate).
            </p>
          </div>
          <ul className="funds">
            {funds.map((f) => (
              <li key={f.label}>
                <div className="fund-top">
                  <b>{f.label}</b>
                  <span className="num">{f.pct}% · {f.amount}</span>
                </div>
                <div className="bar" aria-hidden><span style={{ width: `${f.pct}%` }} /></div>
                <span className="muted small">{f.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="ms-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Milestones</span>
            <h2 id="ms-h" className="h2">From shadow mode to Series A</h2>
          </div>
          <ol className="stages">
            {milestones.map((m) => (
              <li key={m.when}>
                <span className="stage-tag">{m.when}</span>
                <p style={{ color: "var(--fg)" }}>{m.what}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section band-light" aria-labelledby="mkt-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Market</span>
            <h2 id="mkt-h" className="h2">Start narrow in the UK, then Europe</h2>
          </div>
          <div className="reasons">
            <p><b>Beachhead.</b> Funders of UK specialist lenders: bridging, buy-to-let, auto and SME. UK bridging books alone were £12bn in Q3 2026 (a record £13.7bn a year earlier)<Cite n={n("bdla")} />, and every UK property charge has a unique Land Registry title and date.</p>
            <p><b>Next.</b> European asset-based finance is about €4.2tn, with only 13% held by non-banks so far<Cite n={n("oliverwyman")} />. At roughly 1 basis point a year on the non-bank share (about €546bn), the opportunity is about €55m a year (our estimate).</p>
            <p><b>Year-3 target.</b> About £4m ARR is under 10% of that European opportunity. UK bridging is the proof point, not the ceiling.</p>
          </div>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="comp-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Competition</span>
            <h2 id="comp-h" className="h2">Others check their own clients. We are the shared register.</h2>
          </div>
          <div className="table-wrap">
            <table className="compare">
              <thead>
                <tr><th scope="col">Player</th><th scope="col">What it does</th><th scope="col">SoleClaim's edge</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Lenvi ALVIN (UK)</th><td>Loan verification for its own clients, launched Sep 2026<Cite n={n("lenvi")} /></td><td>We work across vendors and never hold lenders' data</td></tr>
                <tr><th scope="row">Setpoint PledgeCheck (US)</th><td>Central cross-lender check, Oct 2025, backed by Citi and Wells Fargo<Cite n={n("setpointpc")} /></td><td>UK and EU focus; records anyone can verify</td></tr>
                <tr><th scope="row">MonetaGo (on Swift)</th><td>Duplicate checks for bank trade-finance documents since 2022<Cite n={n("monetago")} /></td><td>Private-credit loans, not trade documents</td></tr>
                <tr className="us"><th scope="row">SoleClaim</th><td>Neutral, public, verifiable register</td><td>Prevents the duplicate, instead of it being found in court</td></tr>
              </tbody>
            </table>
          </div>
          <p className="table-note">
            A fraudster can use a Lenvi lender and a Setpoint lender at once. Only a shared, neutral register catches that.
            Single-lender tools such as PactFi, Cardo AI, Pledge Path and Fence are partners, not rivals: they can query the register.
          </p>
        </div>
      </section>

      <section className="section band-light" aria-labelledby="inv-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Who we'd approach</span>
            <h2 id="inv-h" className="h2">Investors who already back on-chain credit</h2>
            <p className="lede">A target list from public deal announcements. No relationship with any of them is implied.</p>
          </div>
          <div className="outsiders">
            <article className="outsider glass-light">
              <span className="pill info">Seed lead</span>
              <h3>Castle Island Ventures</h3>
              <p className="muted">Led Valinor's $25m on-chain credit seed<Cite n={n("valinor")} /> and co-led Birch Hill's pre-seed<Cite n={n("birchhill")} /> (2026).</p>
            </article>
            <article className="outsider glass-light">
              <span className="pill info">Seed</span>
              <h3>Maven 11 and ParaFi Capital</h3>
              <p className="muted">Maven 11 joined Valinor's seed. ParaFi co-led Birch Hill and backs Fence.</p>
            </article>
            <article className="outsider glass-light">
              <span className="pill info">Seed</span>
              <h3>Galaxy Ventures</h3>
              <p className="muted">$175m Fund I for early-stage tokenisation<Cite n={n("galaxy")} />; led Fence's $20m Series A<Cite n={n("fence")} />. We'd pitch SoleClaim as complementary to Fence.</p>
            </article>
            <article className="outsider glass-light">
              <span className="pill info">Later rounds</span>
              <h3>Illuminate Financial</h3>
              <p className="muted">Its $135m fund targets Series B and later<Cite n={n("illuminate")} />, with bank LPs including Citi, HSBC and BNP Paribas.</p>
            </article>
          </div>
          <h3 className="h3" style={{ margin: "36px 0 12px" }}>Comparable rounds</h3>
          <div className="table-wrap">
            <table className="compare">
              <thead><tr><th scope="col">Company</th><th scope="col">Round</th><th scope="col">Year</th></tr></thead>
              <tbody>
                <tr><th scope="row">Birch Hill</th><td>$2.5m pre-seed<Cite n={n("birchhill")} /></td><td>2026</td></tr>
                <tr><th scope="row">Valinor</th><td>$25m seed<Cite n={n("valinor")} /></td><td>2026</td></tr>
                <tr><th scope="row">Fence</th><td>$20m Series A<Cite n={n("fence")} /></td><td>2026</td></tr>
                <tr><th scope="row">PactFi</th><td>$25m Series A<Cite n={n("pactfi")} /></td><td>2026</td></tr>
                <tr><th scope="row">Setpoint</th><td>$31m Series B<Cite n={n("setpointb")} /></td><td>2024</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="weak-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Honest weaknesses</span>
            <h2 id="weak-h" className="h2">The questions we'd ask, answered</h2>
          </div>
          <div className="limits">
            <div className="glass limit"><h3>Most losses were fake assets</h3><p>True. Lenders verify that loans are real; we guarantee none is pledged twice. In MFS, the judge cited double pledging specifically.</p></div>
            <div className="glass limit"><h3>Setpoint has the network</h3><p>It proves the demand. We're the neutral layer across vendors, and vendors can be our channel.</p></div>
            <div className="glass limit"><h3>Only members are protected</h3><p>Start where lenders fund the same borrower; make registration a loan condition; backfill on joining; free plan for small lenders.</p></div>
            <div className="glass limit"><h3>Consortia failed before</h3><p>Contour had 22 banks and still closed. Ownership killed it, not the technology, which is why we're one company on a public chain.</p></div>
          </div>
          <div className="cta-row" style={{ marginTop: 32 }}>
            <Link to="/demo" className="btn btn-primary">See it working <span className="arrow" aria-hidden>→</span></Link>
            <Link to="/trust" className="btn btn-ghost">Trust &amp; security</Link>
          </div>
        </div>
      </section>

      <section className="section band-light" aria-labelledby="team-h" style={{ paddingBottom: 24 }}>
        <div className="container split">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="eyebrow">The team</span>
            <h2 id="team-h" className="h2">Five people, three disciplines</h2>
          </div>
          <div className="reasons one-col">
            <p><b>Design &amp; implementation.</b> Dakio Horsfall-Datonte and Ouwen Zhao: the technical design, the smart contract and this site.</p>
            <p><b>Research.</b> Can Ciloglu (Spencer) and Maxime Moscatelli: the cases, the market and the competitors.</p>
            <p><b>Branding &amp; design.</b> Pranavi: the logo and the look of the pitch.</p>
            <p><Link to="/team">Meet the team →</Link></p>
          </div>
        </div>
      </section>

      <section className="band-light" style={{ paddingBlock: 32 }}>
        <div className="container">
          <p className="muted small" style={{ maxWidth: "none" }}>
            SoleClaim is a venture pitch by Group 5 for IB99W0 Blockchain &amp; Distributed Ledger Technology at Warwick Business
            School. This page is part of a university assignment. It is not an offer of, or invitation to buy, any security or
            investment, and no funds are being raised.
          </p>
        </div>
      </section>

      <SourcesSection sources={investorSources} note="Use of funds, milestones, targets and the market estimate are team assumptions." />
    </>
  );
}
