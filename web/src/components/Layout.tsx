import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Mark, Wordmark } from "./Mark";
import { ThemeToggle } from "./ThemeToggle";
import { Welcome } from "./Welcome";
import { SiteTour } from "./SiteTour";
import { contractAddress, explorer, isLocal, shortHex } from "../lib/net";
import { VERIFIED_SOURCE } from "../config";
import { landedOn } from "../lib/landing";

const NAV = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/demo", label: "Live demo" },
  { to: "/borrow", label: "Borrow" },
  { to: "/register", label: "Register" },
  { to: "/pricing", label: "Pricing" },
  { to: "/team", label: "Team" },
];

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className={`site-header${open ? " open" : ""}`}>
      <div className="container">
        <Link to="/" className="brand-link" aria-label="SoleClaim home">
          <Mark size={32} />
          <Wordmark />
        </Link>
        <span className="net-badge" title="A demonstration on a test network: fictional companies, no real money.">
          {isLocal ? "Local test chain" : "Sepolia testnet"}
        </span>
        <nav className="nav" id="site-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
        <Link to="/borrow?guide=1" className="btn btn-primary btn-sm header-cta">
          Try it yourself
        </Link>
        <button className="menu-btn" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <Link to="/" className="brand-link" aria-label="SoleClaim home">
              <Mark size={28} />
              <Wordmark />
            </Link>
            <p className="muted" style={{ fontSize: "0.9rem", maxWidth: "36ch" }}>
              One asset. One claim. A neutral register that stops the same collateral being pledged to two lenders.
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li><Link to="/how-it-works">How it works</Link></li>
              <li><Link to="/demo">Live demo</Link></li>
              <li><Link to="/borrow">Borrow (interactive)</Link></li>
              <li><Link to="/register">Public register</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
              <li><Link to="/dashboard">Lender dashboard (team)</Link></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><Link to="/trust">Trust &amp; security</Link></li>
              <li><Link to="/investors">Investors</Link></li>
              <li><Link to="/team">Meet the team</Link></li>
              <li><Link to="/verify-deck">Verify our deck</Link></li>
            </ul>
          </div>
          <div>
            <h4>On-chain</h4>
            <ul>
              <li>
                {contractAddress ? (
                  <a href={explorer.address(contractAddress)} target="_blank" rel="noreferrer">
                    Contract <span className="mono">{shortHex(contractAddress)}</span> ↗
                  </a>
                ) : (
                  <span className="muted">Contract: awaiting deployment</span>
                )}
              </li>
              {VERIFIED_SOURCE && (
                <li><a href={VERIFIED_SOURCE.etherscan} target="_blank" rel="noreferrer">Verified source code ↗</a></li>
              )}
              <li><a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer">Sepolia Etherscan ↗</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-legal">
          <p>
            SoleClaim is a venture pitch by Group 5 for IB99W0 Blockchain &amp; Distributed Ledger Technology, Warwick Business
            School (10 December 2026). This site is a testnet demonstration: no real money, and every company in the demo is
            fictional. Real cases named on this site are alleged. Prices and targets are team assumptions, not yet tested with
            customers.
          </p>
          <p>Built with AI assistance (Claude, Anthropic).</p>
        </div>
      </div>
    </footer>
  );
}

/** Scroll to the top on a new page, and fade sections in as they scroll into view. */
function PageEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  useEffect(() => {
    document.documentElement.classList.add("js");
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    const watch = () => document.querySelectorAll(".reveal:not(.is-in)").forEach((el) => io.observe(el));
    watch();
    // Pages that load on demand render a moment later.
    const mo = new MutationObserver(watch);
    mo.observe(document.getElementById("main")!, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
  return null;
}

/** A first-time visitor who arrives on the home page goes straight to the borrow guide (a minute, with a
    Skip button). Returning visitors, and anyone arriving on another page by a link, are left where they are. */
function FirstVisit() {
  const navigate = useNavigate();
  useEffect(() => {
    try {
      const before = ["soleclaim-visited", "soleclaim-guide", "soleclaim-welcome"].some((k) => localStorage.getItem(k));
      localStorage.setItem("soleclaim-visited", "1");
      if (before) return;
    } catch {
      return;
    }
    if (landedOn("/")) navigate("/borrow?guide=1", { replace: true });
  }, [navigate]);
  return null;
}

export function Layout() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <FirstVisit />
      <PageEffects />
      <Header />
      <main id="main">
        <Suspense fallback={<div style={{ minHeight: "70vh" }} />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <Welcome />
      <SiteTour />
    </>
  );
}
