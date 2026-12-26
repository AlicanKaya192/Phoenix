import type { LoginListing } from "../protokol/uretilen/LoginListing";

const saat = (saatler: number, dakika: number) => new Date(2026, 11, 18, saatler, dakika).getTime();

/** What the design's frame shows: two logins, one fill and one that was not done. */
export const ORNEK_KASA: LoginListing = {
  on: true,
  browser_on: true,
  logins: [
    {
      id: "bir",
      name: "Odyssey yerel giriş",
      place: "localhost:5173",
      has_username: true,
      has_password: true,
      is_local: true,
    },
    {
      id: "iki",
      name: "Odyssey test sunucusu",
      place: "odyssey.example",
      has_username: true,
      has_password: true,
      is_local: false,
    },
  ],
  fills: [
    { at_ms: saat(14, 51), place: "localhost:5173", outcome: "filled" },
    { at_ms: saat(14, 40), place: "odyssey-demo.example", outcome: "no_login" },
  ],
};

/** The card's frame: one login, its page and where its form goes. */
export const ORNEK_DOLDURMA = {
  action: "fill",
  mark: 2,
  shown: {
    site: "localhost",
    element: null,
    login: {
      name: "Odyssey yerel giriş",
      page: "http://localhost:5173/giris",
      sends_to: ["http://localhost:5173/api/oturum"],
      username: true,
      password: true,
      is_local: true,
    },
  },
};
