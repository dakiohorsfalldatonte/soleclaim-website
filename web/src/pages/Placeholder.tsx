import { Link } from "react-router-dom";

export default function Placeholder({ eyebrow, title, summary }: { eyebrow: string; title: string; summary: string }) {
  return (
    <section className="section band-dark">
      <div className="container placeholder">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="h2">{title}</h1>
        <p className="lede">{summary}</p>
        <p className="muted">This page is being built next.</p>
        <div className="cta-row">
          <Link to="/" className="btn btn-ghost">Back to home</Link>
        </div>
      </div>
    </section>
  );
}
