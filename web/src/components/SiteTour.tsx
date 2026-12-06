// The optional tour of the whole website. It never starts by itself: only from a "Take the website tour"
// button (the home page, the first-visit card, the end of the borrow guide), which links to /?tour=1.
// It goes page by page with the same spotlight as the Borrow guide: the page blurs except the part being
// explained. Each stop moves on by itself after a few seconds (paused while the mouse is on the card);
// Next and Back skip ahead or go back, and Skip ends it at once.
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { networkLabel } from "../lib/net";
import { bringIntoView, Spotlight } from "./Spotlight";

const STEP_MS = 9_500;
const chain = networkLabel === "Sepolia" ? "Sepolia, Ethereum's public test network" : "the test chain";

type Stop = { path: string; selector: string; page: string; title: string; body: string; press?: boolean };
const STOPS: Stop[] = [
  {
    path: "/",
    selector: ".hero-copy",
    page: "Home",
    title: "One asset. One claim.",
    body: "Some borrowers pledge the same property to two lenders, and neither lender can see it. SoleClaim is a shared register on a public blockchain where each asset can only be pledged once.",
  },
  {
    path: "/",
    selector: ".hero .sim",
    page: "Home",
    title: "The problem in ten seconds",
    body: "One property, two lenders. Watch the second pledge get refused: the register already holds the first one.",
  },
  {
    path: "/",
    selector: ".live-strip",
    page: "Home",
    title: "Live from the blockchain",
    body: `These numbers are read straight from ${chain} every few seconds: pledges sealed and double pledges blocked, including any made today.`,
  },
  {
    path: "/",
    selector: ".video-frame",
    page: "Home",
    title: "The story in 60 seconds",
    body: "Our animation: one building, two lenders, and how SoleClaim stops the second pledge. Press play, with the sound on.",
  },
  {
    path: "/",
    selector: ".cases",
    page: "Home",
    title: "This really happens",
    body: "Double pledging has cost lenders billions. Each time the cause was the same: no lender could see what the borrower had already pledged elsewhere.",
  },
  {
    path: "/how-it-works",
    selector: 'section[aria-labelledby="fp-h"] .section-head',
    page: "How it works",
    title: "Step 1: a fingerprint, not the data",
    body: "The lender turns the Land Registry title and charge date into a keyed fingerprint. Two lenders get the same fingerprint for the same charge, but nobody can turn it back into the property.",
  },
  {
    path: "/how-it-works",
    selector: 'section[aria-labelledby="contract-h"] .rules',
    page: "How it works",
    title: "Step 2: the smart contract",
    body: "Three checks: is the caller an approved lender, did the borrower sign this exact pledge, and is the fingerprint unused? A second pledge is refused and recorded for good.",
  },
  {
    path: "/demo",
    selector: ".demo-intro .section-head",
    page: "Live demo",
    title: "Watch it on the real chain",
    body: `A scripted double pledge between two lenders, where every step is a real transaction on ${chain}, linked to Etherscan.`,
  },
  {
    path: "/register",
    selector: 'section[aria-labelledby="lookup-h"]',
    page: "Register",
    title: "Anyone can check, for free",
    body: "The public register: type a title and charge date to see whether a charge is already pledged. A check is a free read of the blockchain.",
  },
  {
    path: "/pricing",
    selector: 'section[aria-labelledby="plans-h"] .section-head',
    page: "Pricing",
    title: "How we make money",
    body: "Lenders pay a yearly plan sized by their loan book: free under £25m, then £5,000 to £75,000 a year. Registering a loan is never charged, so lenders register everything.",
  },
  {
    path: "/pricing",
    selector: 'section[aria-labelledby="out-h"] .section-head',
    page: "Pricing",
    title: "And from those who check",
    body: "Auditors and loan-book buyers pay per check: £1,000 per lender audited, or £5.50 per loan in a pool. Rating agencies check for free and bring paying issuers.",
  },
  {
    path: "/trust",
    selector: 'section[aria-labelledby="commit-h"] .section-head',
    page: "Trust",
    title: "Private where it counts",
    body: "Five commitments we can be held to, how we handle UK GDPR, and the honest limits of what a register can prove.",
  },
  {
    path: "/investors",
    selector: ".stats.kpis",
    page: "Investors",
    title: "The ask",
    body: "A £2.5m seed round, about 20 months of runway, to reach 10 paying lenders. The page covers use of funds, milestones, the market and the competition.",
  },
  {
    path: "/team",
    selector: ".team-group",
    page: "Team",
    title: "The team",
    body: "Group 5: who did what, and how the work fits together.",
  },
  {
    path: "/",
    selector: ".hero .cta-row .btn-primary",
    page: "Home",
    title: "Now try it yourself",
    body: "Borrow against a made-up property, try to pledge it twice, and watch the blockchain stop you. It takes under a minute, with a guide.",
    press: true,
  },
];

export function SiteTour() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [i, setI] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const stop = i === null ? null : STOPS[i];

  // The "Take the website tour" buttons: /?tour=1.
  useEffect(() => {
    if (pathname === "/" && new URLSearchParams(search).get("tour") === "1") {
      setI(0);
      navigate("/", { replace: true });
    }
  }, [pathname, search, navigate]);

  // Go to each stop's page; if the visitor leaves for a page the tour isn't on, the tour ends.
  useEffect(() => {
    if (!stop) return;
    if (pathname !== stop.path) navigate(stop.path);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  useEffect(() => {
    if (stop && pathname !== stop.path && !STOPS.some((s) => s.path === pathname)) setI(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // While the tour is on, the first-visit card isn't needed anywhere.
  useEffect(() => {
    if (i === null) return;
    try {
      localStorage.setItem("soleclaim-welcome", "1");
    } catch {
      /* fine */
    }
  }, [i]);

  // Bring each part into view once its page has loaded.
  useEffect(() => {
    if (!stop) return;
    let tries = 0;
    let t = 0;
    const go = () => {
      const el = document.querySelector<HTMLElement>(stop.selector);
      if (el && location.pathname === stop.path) bringIntoView(el);
      else if (tries++ < 40) t = window.setTimeout(go, 100);
    };
    t = window.setTimeout(go, 250);
    return () => clearTimeout(t);
  }, [stop]);

  // Esc ends the tour.
  useEffect(() => {
    if (i === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setI(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i]);

  if (i === null || !stop) return null;
  const last = i === STOPS.length - 1;
  const next = () => setI(last ? null : i + 1);

  return (
    <>
      {pathname === stop.path && <Spotlight selector={stop.selector} label={stop.press ? (touch ? "Tap here" : "Click here") : "Look here"} />}
      <aside
        className="site-tour glass"
        role="dialog"
        aria-label="Tour of the SoleClaim website"
        aria-live="polite"
        onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
        onPointerLeave={() => setPaused(false)}
      >
        <div className="st-top">
          <span className="st-count">
            Website tour · {stop.page} · {i + 1} of {STOPS.length}
          </span>
          <button className="st-skip" onClick={() => setI(null)}>
            Skip tour <span aria-hidden>×</span>
          </button>
        </div>
        <p className="st-title">{stop.title}</p>
        <p className="st-body">{stop.body}</p>
        {!last && (
          <div className="st-bar" aria-hidden>
            <span key={i} style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: paused ? "paused" : "running" }} onAnimationEnd={next} />
          </div>
        )}
        <div className="st-actions">
          {i > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <span className="st-spacer" />
          {last ? (
            <>
              <button className="st-skip" onClick={() => setI(null)}>
                Explore on my own
              </button>
              <Link to="/borrow?guide=1" className="btn btn-primary btn-sm" onClick={() => setI(null)}>
                Start the guided demo <span className="arrow" aria-hidden>→</span>
              </Link>
            </>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={next}>
              Next <span className="arrow" aria-hidden>→</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
