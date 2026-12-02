import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Mark, Wordmark } from "./Mark";
import { contractAddress, explorer, isLocal, shortHex } from "../lib/chain";
import { VERIFIED_SOURCE } from "../config";

const NAV = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/demo", label: "Live demo" },
  { to: "/borrow", label: "Borrow" },
  { to: "/register", label: "Register" },
  { to: "/pricing", label: "Pricing" },
  { to: "/trust", label: "Trust & security" },
  { to: "/investors", label: "Investors" },
  { to: "/team", label: "Team" },
];

function TestnetBar() {
  return (
    <div className="testnet-bar" role="note">
      <div className="container">
        <span>
          <b>Testnet demo</b> · {isLocal ? "Local test chain" : "Ethereum Sepolia"}
        </span>
        <span>Fictional companies · no real money</span>
      </div>
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className={`site-header${open ? " open" : ""}`}>
      <div className="container">
        <Link to="/" className="brand-link" aria-label="SoleClaim home">
          <Mark size={34} />
          <Wordmark />
        </Link>
        <nav className="nav" id="site-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/demo" className="btn btn-primary header-cta">
          Try the live demo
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
    <footer className="site-footer band-dark">
      <div className="container">
        <div className="footer-grid">
          <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <Link to="/" className="brand-link" aria-label="SoleClaim home">
              <Mark size={30} />
              <Wordmark />
            </Link>
            <p className="muted" style={{ fontSize: "0.9rem" }}>
              One asset. One claim. A neutral register that stops the same collateral being pledged to two lenders.
            </p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li><Link to="/how-it-works">How the check works</Link></li>
              <li><Link to="/demo">Live demo</Link></li>
              <li><Link to="/borrow">Borrow (interactive)</Link></li>
              <li><Link to="/dashboard">Lender dashboard (team)</Link></li>
              <li><Link to="/register">Public register</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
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
                    Contract {shortHex(contractAddress)} ↗
                  </a>
                ) : (
                  <span className="muted">Contract: awaiting deployment</span>
                )}
              </li>
              {VERIFIED_SOURCE && (
                <li><a href={VERIFIED_SOURCE.blockscout} target="_blank" rel="noreferrer">Verified source code ↗</a></li>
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

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export function Layout() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <ScrollToTop />
      <TestnetBar />
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
