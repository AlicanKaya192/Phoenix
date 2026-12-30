import type { PhoneInvitation } from "../protokol/uretilen/PhoneInvitation";
import type { PhoneState } from "../protokol/uretilen/PhoneState";

/** The design's sample phones (v3.py `phone_page`). */
export const ORNEK_AN = Date.UTC(2026, 11, 17, 11, 54);

export const ORNEK_TELEFON: PhoneState = {
  on: true,
  listens: true,
  shows_all: false,
  shown: [],
  phones: [
    {
      id: "a",
      name: "Galaxy S24",
      rights: { writes: true, answers: true, used: true, reads_vault: false },
      connected: true,
      last_seen_at_ms: ORNEK_AN,
      has_hands: true,
    },
    {
      id: "b",
      name: "Tablet",
      rights: { writes: false, answers: false, used: false, reads_vault: false },
      connected: false,
      last_seen_at_ms: ORNEK_AN - 3 * 24 * 3600 * 1000,
      has_hands: false,
    },
  ],
  invitation: null,
};

/** Looks like a code, and says nothing. */
function ornekKarekod(): string[] {
  const BOY = 33;
  const kose = (x: number, y: number) => {
    const uzak = Math.max(Math.abs(x - 3), Math.abs(y - 3));
    return uzak === 3 || uzak <= 1 ? "1" : "0";
  };
  const kare = (x: number, y: number) => {
    const sagda = x >= BOY - 8;
    const altta = y >= BOY - 8;
    if ((x < 8 && y < 8) || (sagda && y < 8) || (x < 8 && altta)) {
      const [ic, dis] = [sagda ? BOY - 1 - x : x, altta ? BOY - 1 - y : y];
      return ic < 7 && dis < 7 ? kose(ic, dis) : "0";
    }
    return (x * 7 + y * 13 + x * y) % 5 < 2 ? "1" : "0";
  };
  return Array.from({ length: BOY }, (_, y) =>
    Array.from({ length: BOY }, (_, x) => kare(x, y)).join(""),
  );
}

export const ORNEK_DAVET: PhoneInvitation = {
  stage: "shown",
  digits: "48291374",
  text: "PHOENIX1:ORNEK",
  qr: ornekKarekod(),
  until_ms: ORNEK_AN + (4 * 60 + 52) * 1000,
};

export const ORNEK_DOGRULAMA: PhoneInvitation = {
  stage: "asked",
  name: "Galaxy S24",
  code: "482913",
  until_ms: ORNEK_AN + 4 * 60 * 1000,
  confirmed_there: false,
};
