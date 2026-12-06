// The page this visit started on: a first visit, a refresh, or a link from outside (like the QR code).
// Read once when the site loads, so a page can tell "they just arrived here" from "they clicked through to here".
const landingPath = window.location.pathname;
let used = false;

/** True if this page load started on `path` and no earlier visit to it in this load has claimed that. */
export function landedOn(path: string) {
  return !used && landingPath === path;
}
/** Mark the landing as handled, so coming back by a link later doesn't count. */
export function claimLanding() {
  used = true;
}
