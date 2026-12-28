import type { BrowserListing } from "../protokol/uretilen/BrowserListing";

/** What the design's frame shows: three sites and one browser that is open. */
export const ORNEK_TARAYICI: BrowserListing = {
  on: true,
  allowed: true,
  program: "Microsoft Edge",
  sites: ["developer.mozilla.org", "docs.python.org", "localhost"],
  minutes: 30,
  visits_unasked: false,
  writes_secrets: false,
  open: [
    { session_id: "ornek", site: "docs.python.org", until_ms: Date.UTC(2026, 11, 18, 12, 30) },
  ],
};
