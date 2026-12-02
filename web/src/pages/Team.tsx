import { Link } from "react-router-dom";
import "../styles/pages.css";
import { PageHeader } from "../components/PageHeader";
import { initials, team, type Member, type Role } from "../content/team";

const ROLES: { role: Role; summary: string }[] = [
  { role: "Design & implementation", summary: "Turned the idea into a working register: the fingerprint, the smart contract, the Sepolia demo and this site." },
  { role: "Research", summary: "Found the problem and the evidence: the fraud cases, the market, the competitors and the investors." },
  { role: "Branding & design", summary: "Made SoleClaim recognisable: the logo and the look of the pitch." },
];

function Avatar({ m }: { m: Member }) {
  return (
    <span className="avatar" aria-hidden={!m.photo}>
      {m.photo ? <img src={m.photo} alt={`Photo of ${m.name}`} loading="lazy" /> : <span>{initials(m.name)}</span>}
    </span>
  );
}

export default function Team() {
  return (
    <>
      <PageHeader eyebrow="Meet the team" title="The people behind SoleClaim">
        Group 5 of IB99W0 Blockchain &amp; Distributed Ledger Technology at Warwick Business School. One team covering research,
        design and implementation, and branding.
      </PageHeader>

      <section className="section band-light" aria-label="Team members">
        <div className="container team-groups">
          {ROLES.map(({ role, summary }) => {
            const people = team.filter((m) => m.role === role);
            if (people.length === 0) return null;
            return (
              <div key={role} className="team-group">
                <div className="team-group-head">
                  <span className="eyebrow">{role}</span>
                  <p className="muted">{summary}</p>
                </div>
                <div className="team-cards">
                  {people.map((m) => (
                    <article key={m.id} className="person">
                      <Avatar m={m} />
                      <div className="person-body">
                        <h2>{m.name}</h2>
                        <span className="pill info">{m.role}</span>
                        <p>{m.focus}</p>
                        {m.bio && <p className="muted">{m.bio}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section band-dark" aria-labelledby="fit-h">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How the work fits together</span>
            <h2 id="fit-h" className="h2">From a problem to a working register</h2>
          </div>
          <ol className="stages three">
            <li>
              <span className="stage-tag">Research</span>
              <b>Is the problem real?</b>
              <p>Tricolor, First Brands and MFS; who already tries to solve it; what lenders pay today. Every figure checked against its source.</p>
            </li>
            <li>
              <span className="stage-tag">Design &amp; implementation</span>
              <b>Can it be built honestly?</b>
              <p>The keyed fingerprint, the three-check contract, a live demo on Sepolia, and limits stated plainly.</p>
            </li>
            <li>
              <span className="stage-tag">Branding &amp; design</span>
              <b>Will people recognise it?</b>
              <p>One asset, one claim: the S inside an open C, and a pitch that looks like the product.</p>
            </li>
          </ol>
          <div className="cta-row" style={{ marginTop: 32 }}>
            <Link to="/demo" className="btn btn-primary">See what we built <span className="arrow" aria-hidden>→</span></Link>
            <Link to="/investors" className="btn btn-ghost">Investor summary</Link>
          </div>
        </div>
      </section>
    </>
  );
}
