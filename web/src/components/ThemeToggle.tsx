// Light / dark switch. index.html sets data-theme before the first paint (saved choice, else the
// device setting); this button flips it and remembers the choice. Until someone picks, the site
// keeps following the device setting.
import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "soleclaim-theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function saved(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

function apply(t: Theme) {
  const html = document.documentElement;
  // Fade the colours across for a moment (skipped when the visitor prefers less motion).
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    html.classList.add("theme-fade");
    window.setTimeout(() => html.classList.remove("theme-fade"), 400);
  }
  html.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#090e1a" : "#ffffff");
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));

  // Follow the device setting while the visitor hasn't chosen.
  useEffect(() => {
    const m = media();
    const onChange = () => {
      if (saved()) return;
      const t: Theme = m.matches ? "dark" : "light";
      apply(t);
      setTheme(t);
    };
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";
  const flip = () => {
    apply(next);
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: the choice just won't be remembered */
    }
  };

  return (
    <button className="theme-btn" onClick={flip} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <svg className="sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
      </svg>
      <svg className="moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z" />
      </svg>
    </button>
  );
}
