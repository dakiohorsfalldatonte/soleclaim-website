// First visit on a page other than Home (Home sends first-timers straight to the borrow guide): a small
// card offering the one-minute guided demo, or the optional website tour, so the
// site explains itself with nobody presenting. Hidden on the Borrow page (its guide starts by itself) and
// the team dashboard.
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

const KEY = "soleclaim-welcome";
const seen = () => {
  try {
    return localStorage.getItem(KEY) === "1" || Boolean(localStorage.getItem("soleclaim-guide"));
  } catch {
    return true;
  }
};
const remember = () => {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* fine */
  }
};

export function Welcome() {
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);
  const here = pathname !== "/borrow" && pathname !== "/dashboard";

  useEffect(() => {
    if (!here || seen()) return setShow(false);
    const t = setTimeout(() => setShow(true), 1200);
    return () => clearTimeout(t);
  }, [here]);

  if (!show) return null;
  const close = () => {
    remember();
    setShow(false);
  };
  return (
    <aside className="welcome glass" role="dialog" aria-label="Guided demo">
      <button className="welcome-x" onClick={close} aria-label="Close">
        ×
      </button>
      <span className="eyebrow">New here?</span>
      <p className="welcome-title">Try SoleClaim in under a minute</p>
      <p className="welcome-body">
        A guide walks you through it: borrow against a made-up property, try to pledge it twice, and watch the blockchain stop
        you. Or take a two-minute tour of the whole website.
      </p>
      <div className="welcome-actions">
        <Link to="/borrow?guide=1" className="btn btn-primary btn-sm" onClick={close}>
          Start the guided demo <span className="arrow" aria-hidden>→</span>
        </Link>
        <Link to="/?tour=1" className="btn btn-ghost btn-sm" onClick={close}>
          Website tour
        </Link>
        <button className="welcome-later" onClick={close}>
          Not now
        </button>
      </div>
    </aside>
  );
}
