import { useState } from "react";
import { Link } from "react-router-dom";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { Cite, SourcesSection, numberer } from "../components/Sources";
import { pricingSources } from "../content/sources";
import { auditPrice, gbp, lenderPlans, portfolioCheckPrice, recommendPlan } from "../content/pricing";

const n = numberer(pricingSources);

const faqs = [
  {
    q: "Why do you never charge per registration?",
    a: "Gaps in the register are where fraud hides. Every plan, including the free one, registers the whole loan book, so every check is as complete as it can be.",
  },
  {
    q: "Why is there a free plan?",
    a: "A small lender's registered loans make every paying lender's check more complete: a loan that isn't registered can't trigger a warning. Community lenders pay for checks, are capped at 35 a year and get no Watch alerts, so a lender that lends regularly moves to Lite.",
  },
  {
    q: "Why cap checks at 35 a year without a plan?",
    a: "So that pay-per-check stays a taster. A £10m lender needs roughly 60 to 100 checks a year, so regular lenders reach the cap within months and choose a plan. Everything spent on check bundles in the last 12 months comes off the first year of a plan.",
  },
  {
    q: "Why are rating agencies free?",
    a: "In bond deals the issuer pays the rating agencies. Free access turns agencies into demand: once an agency asks whether a pool has been checked on SoleClaim, the issuer pays for the check and the monitoring. It is the same model as Confirmation.com, where banks pay nothing and auditors pay.",
  },
  {
    q: "Why a £2,500 minimum and a £50,000 maximum on a portfolio check?",
    a: "Our choice. The minimum covers onboarding a non-member (identity and sanctions checks, an agreement) and producing a signed report. The cap keeps very large books affordable: 50,000 loans would otherwise cost £275,000, and big buyers know their worst case up front.",
  },
  {
    q: "Are there discounts?",
    a: "Not for now. Everyone pays the listed price. Only Enterprise plans (from £150,000) are agreed case by case. Every new lender can run a free 3-month shadow trial first.",
  },
];

function LenderCalculator() {
  const [book, setBook] = useState(70);
  const [checks, setChecks] = useState(80);
  const r = recommendPlan(book, checks);
  return (
    <div className="calc glass">
      <div className="calc-inputs">
        <label htmlFor="calc-book">
          <span>Collateral you protect</span>
          <span className="calc-value num">£{book.toLocaleString("en-GB")}m</span>
          <input id="calc-book" type="range" min={5} max={3000} step={5} value={book} onChange={(e) => setBook(Number(e.target.value))} />
        </label>
        <label htmlFor="calc-checks">
          <span>Checks you run a year</span>
          <span className="calc-value num">{checks.toLocaleString("en-GB")}</span>
          <input id="calc-checks" type="range" min={0} max={500} step={5} value={checks} onChange={(e) => setChecks(Number(e.target.value))} />
        </label>
      </div>
      <div className="calc-result" aria-live="polite">
        <span className="eyebrow">Your plan</span>
        <b className="calc-plan">{r.plan.name}</b>
        <span className="calc-price num">{r.yearly === null ? "From £150,000 a year" : r.yearly === 0 ? "Free" : `${gbp(r.yearly)} a year`}</span>
        <p>{r.note}</p>
        {r.yearly !== null && r.yearly > 0 && book >= 1 && (
          <p className="muted calc-share">
            That is about {((r.yearly / (book * 1_000_000)) * 100).toFixed(3)}% of the collateral you protect.
          </p>
        )}
      </div>
    </div>
  );
}

function PortfolioCalculator() {
  const [loans, setLoans] = useState(850);
  const price = portfolioCheckPrice(loans);
  const raw = loans * 5.5;
  return (
    <div className="mini-calc">
      <label htmlFor="calc-loans">Loans in the pool</label>
      <input id="calc-loans" type="number" min={1} max={100000} value={loans} onChange={(e) => setLoans(Math.max(1, Number(e.target.value) || 1))} />
      <p className="num">
        <b>{gbp(price)}</b>{" "}
        <span className="muted">
          {raw < 2500 ? "(the £2,500 minimum)" : raw > 50000 ? "(the £50,000 maximum)" : `(${loans.toLocaleString("en-GB")} × £5.50)`}
        </span>
      </p>
    </div>
  );
}

function AuditCalculator() {
  const [audits, setAudits] = useState(8);
  const a = auditPrice(audits);
  return (
    <div className="mini-calc">
      <label htmlFor="calc-audits">Lender audits a year</label>
      <input id="calc-audits" type="number" min={1} max={200} value={audits} onChange={(e) => setAudits(Math.max(1, Number(e.target.value) || 1))} />
      <p className="num">
        <b>{gbp(a.best)}</b>{" "}
        <span className="muted">{a.perAudit <= a.unlimited ? `(${audits} × £1,000)` : "(the £20,000 unlimited plan is cheaper)"}</span>
      </p>
    </div>
  );
}

export default function Pricing() {
  return (
    <>
      <PageHeader eyebrow="Pricing" title="Open prices. Registrations always unlimited.">
        Lenders pay a yearly plan sized by the collateral they protect. Borrowers are always free. Auditors, loan buyers and
        bond issuers pay for the checks they run. No discounts for now: everyone pays the listed price.
      </PageHeader>

      {/* ---------- Lender plans ---------- */}
      <section className="section band-light" aria-labelledby="plans-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">1 · Lenders</span>
            <h2 id="plans-h" className="h2">Yearly plans, sized by your book</h2>
          </div>
          <div className="plans">
            {lenderPlans.map((p) => (
              <article key={p.id} className={`plan plan-${p.id}`}>
                <header>
                  <h3>{p.name}</h3>
                  <span className="plan-band">{p.band} protected</span>
                </header>
                <p className="plan-price num">
                  {p.price}
                  {p.price !== "Free" && !p.price.startsWith("From") && <span> / year</span>}
                </p>
                {p.perMonth && <p className="plan-month">{p.perMonth}, billed monthly if you prefer</p>}
                <ul>
                  {p.includes.map((i) => (
                    <li key={i} className={i.startsWith("No ") ? "no" : undefined}>{i}</li>
                  ))}
                </ul>
                <p className="plan-example">Example: {p.example}</p>
              </article>
            ))}
          </div>
          <p className="table-note">
            One Community plan per group of companies; book size is declared yearly and checked against the accounts. Paid plans
            run for one year and can be billed monthly. Every new lender can run a free 3-month shadow trial first.
          </p>
        </div>
      </section>

      {/* ---------- Calculator ---------- */}
      <section className="section band-dark" aria-labelledby="calc-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Which plan?</span>
            <h2 id="calc-h" className="h2">Find your plan in two numbers</h2>
          </div>
          <LenderCalculator />
        </div>
      </section>

      {/* ---------- Pay per check ---------- */}
      <section className="section band-light" aria-labelledby="ppc-h">
        <div className="container split">
          <div className="section-head">
            <span className="eyebrow">2 · Pay per check</span>
            <h2 id="ppc-h" className="h2">Without a plan, checks are a taster</h2>
            <p className="lede">
              For Community members and non-members. A check is cheaper than a Land Registry title copy (£7)
              <Cite n={n("landregistry")} />, but capped, because regular lending needs a plan.
            </p>
          </div>
          <dl className="ladder">
            <div><dt>First 5 checks each year</dt><dd>Free</dd></div>
            <div><dt>Then, in bundles of up to 15</dt><dd>£5.50 per check · £82.50 a bundle</dd></div>
            <div><dt>At most 2 bundles a year</dt><dd>35 checks, £165 at most</dd></div>
            <div><dt>Move to a plan</dt><dd>Bundle spend in the last 12 months comes off your first year</dd></div>
          </dl>
        </div>
      </section>

      {/* ---------- Outsiders ---------- */}
      <section className="section band-dark" id="outsiders" aria-labelledby="out-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">3 · Outsiders who check</span>
            <h2 id="out-h" className="h2">For auditors, loan buyers and bond issuers</h2>
            <p className="lede">They check loans but never lend, so the 35-check cap would stop them working. Only non-lenders qualify.</p>
          </div>
          <div className="outsiders">
            <article className="glass outsider">
              <span className="pill info">Audit firms</span>
              <h3>Audit</h3>
              <p className="plan-price num">£1,000 <span>per lender audited</span></p>
              <p className="muted">or £20,000 a year for unlimited audits. Unlimited checks on the audited lender's registered loans and a signed report for the audit file.</p>
              <AuditCalculator />
              <p className="why">£1,000 is about 1.4% of a lender audit fee like MFS's reported £72,375<Cite n={n("mfsaudit")} />. Over 20,000 audit firms already pay for Confirmation.com<Cite n={n("confirmation")} />.</p>
            </article>
            <article className="glass outsider">
              <span className="pill info">Loan-book buyers · bond issuers</span>
              <h3>Portfolio check</h3>
              <p className="plan-price num">£5.50 <span>per loan</span></p>
              <p className="muted">Minimum £2,500, maximum £50,000 per pool. One signed report covering every loan, before you buy or before the bonds are sold.</p>
              <PortfolioCalculator />
              <p className="why">About £4,700 to check a £465m book like the one Aldermore bought in March 2026<Cite n={n("aldermore")} />. UK rules already require an independent sample check before STS bonds<Cite n={n("secn")} />.</p>
            </article>
            <article className="glass outsider">
              <span className="pill info">Bond issuers</span>
              <h3>Pool monitoring</h3>
              <p className="plan-price num">£2,500 <span>per pool per year</span></p>
              <p className="muted">After the sale: the issuer, the bond trustee and the rating agency are alerted if anyone tries to pledge or check an asset in the pool.</p>
            </article>
            <article className="glass outsider">
              <span className="pill ok">Rating agencies</span>
              <h3>Read access</h3>
              <p className="plan-price num">Free</p>
              <p className="muted">Check reports and monitoring alerts for the deals they rate. Issuers pay agencies' fees, so agencies bring us paying issuers<Cite n={n("cra")} />.</p>
            </article>
          </div>
        </div>
      </section>

      {/* ---------- Why they pay ---------- */}
      <section className="section band-light" aria-labelledby="why-pay-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Why lenders pay</span>
            <h2 id="why-pay-h" className="h2">One avoided loss pays for years of the plan</h2>
          </div>
          <div className="versus">
            <div className="versus-side bad">
              <b className="num">£228m</b>
              <span>Barclays' impairment linked to MFS alone, Q1 2026<Cite n={n("barclays")} /></span>
            </div>
            <span className="versus-mid">vs</span>
            <div className="versus-side ok">
              <b className="num">£75k</b>
              <span>One year of SoleClaim for a Growth lender</span>
            </div>
          </div>
          <div className="reasons">
            <p><b>Lenders already pay to check collateral.</b> A single field exam costs about $5,000–$25,000<Cite n={n("fieldexam")} />, a Land Registry copy £7 a title. None of those checks can see what's pledged elsewhere.</p>
            <p><b>Lenders already share fraud data.</b> UK lenders have used National Hunter since 1993<Cite n={n("nhunter")} />. A shared register is the same habit, made verifiable.</p>
            <p><b>Coverage is the product.</b> That's why registrations are never charged and small lenders can join free.</p>
          </div>
        </div>
      </section>

      {/* ---------- Joining ---------- */}
      <section className="section band-dark" aria-labelledby="join-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Joining</span>
            <h2 id="join-h" className="h2">From trial to live in four stages</h2>
          </div>
          <ol className="stages">
            <li><span className="stage-tag">Months 1–3</span><b>Shadow trial</b><p>Free. SoleClaim runs on your old loan tapes with no live money, so you see the value before paying.</p></li>
            <li><span className="stage-tag">Before sealing</span><b>Membership checks</b><p>Registered company; FCA-authorised or registered; checks on directors, owners, sanctions and FCA warnings; proof of real lending; signed rulebook.</p></li>
            <li><span className="stage-tag">Within 60 days</span><b>Register your book</b><p>Your existing loans are fingerprinted and registered, so nothing you already fund is left outside the register.</p></li>
            <li><span className="stage-tag">Live</span><b>Register first, fund after</b><p>New loans are funded only once the pledge shows as sealed. Releases need two-person approval inside your firm.</p></li>
          </ol>
        </div>
      </section>

      {/* ---------- Sample report ---------- */}
      <section className="section band-light" aria-labelledby="report-h">
        <div className="container split">
          <div className="section-head">
            <span className="eyebrow">What you get</span>
            <h2 id="report-h" className="h2">A signed check report</h2>
            <p className="lede">Auditors, buyers and issuers receive one report per job. A clean result means "no registered pledge", not "no pledge anywhere".</p>
          </div>
          <figure className="report" aria-label="Sample check report with fictional data">
            <div className="report-top">
              <b>SoleClaim · Portfolio check report</b>
              <span className="pill warn">Sample · fictional</span>
            </div>
            <dl>
              <div><dt>Requested by</dt><dd>Meridian Credit Fund</dd></div>
              <div><dt>Pool</dt><dd>Bridging book, 850 loans</dd></div>
              <div><dt>No registered pledge</dt><dd className="ok">847</dd></div>
              <div><dt>Pledged to another member</dt><dd className="bad">2</dd></div>
              <div><dt>Other charge on the same title (warning)</dt><dd className="warn">1</dd></div>
              <div><dt>Price</dt><dd>£4,675 (850 × £5.50)</dd></div>
              <div><dt>Register state at</dt><dd className="mono">block 12,256,350</dd></div>
              <div><dt>Signature</dt><dd className="mono">0x4f2a…c91e (SoleClaim report key)</dd></div>
            </dl>
            <figcaption>Meridian can drop or renegotiate the two loans before paying.</figcaption>
          </figure>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="section band-light" aria-labelledby="pfaq-h" style={{ paddingTop: 0 }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <div className="section-head">
            <span className="eyebrow">Questions</span>
            <h2 id="pfaq-h" className="h2">Why the prices are shaped this way</h2>
          </div>
          <div className="faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <div className="cta-row" style={{ marginTop: 32 }}>
            <Link to="/demo" className="btn btn-primary">Try the live demo <span className="arrow" aria-hidden>→</span></Link>
            <Link to="/how-it-works" className="btn btn-ghost">How the check works</Link>
          </div>
        </div>
      </section>

      <SourcesSection
        sources={pricingSources}
        note="Prices and targets are team assumptions, not yet tested with customers. The sources support the reasons, not the prices themselves."
      />
    </>
  );
}
