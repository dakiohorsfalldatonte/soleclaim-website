// First visit: a small card offering the two-minute guided demo, so the site explains itself with
// nobody presenting. Hidden on the Borrow page (the guide is already there) and the team dashboard.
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
      <p className="welcome-title">Try SoleClaim in 2 minutes</p>
      <p className="welcome-body">
        A guide walks you through it: borrow against a made-up property, try to pledge it twice, and watch the blockchain stop you.
        No wallet or sign-up needed.
      </p>
      <div className="welcome-actions">
        <Link to="/borrow?guide=1" className="btn btn-primary btn-sm" onClick={remember}>
          Start the guided demo <span className="arrow" aria-hidden>→</span>
        </Link>
        <button className="welcome-later" onClick={close}>
          Not now
        </button>
      </div>
    </aside>
  );
}
