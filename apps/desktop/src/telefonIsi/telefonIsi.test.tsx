import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Izin } from "../durum/sohbet";
import { aracHedefi, aracSimgesi } from "../sohbet/arac";
import { IzinKarti } from "../sohbet/IzinKarti";
import { TELEFON_ARACI, telefonAdimi } from "./adim";

const DOKUN = { action: "tap", mark: 3, shown: { app: "WhatsApp", element: "Gönder" } };

describe("a step on the user's phone", () => {
  it("is read only from the tool for it, and only when the action is known", () => {
    expect(telefonAdimi(TELEFON_ARACI, DOKUN)).toEqual({
      eylem: "tap",
      uygulama: "WhatsApp",
      oge: "Gönder",
      metin: null,
    });
    expect(telefonAdimi("Bash", DOKUN)).toBeNull();
    expect(telefonAdimi(TELEFON_ARACI, { action: "format" })).toBeNull();
  });

  it("is named by the app and the thing", () => {
    expect(aracSimgesi(TELEFON_ARACI)).toBe("phone");
    expect(aracHedefi(TELEFON_ARACI, DOKUN)).toBe("WhatsApp · Gönder");
  });

  it("says on its card which app it is in and what is touched", () => {
    const izin = {
      tur: "izin",
      kimlik: 1,
      istekKimligi: "i",
      parmakIzi: "p",
      arac: TELEFON_ARACI,
      girdi: DOKUN,
      risk: "destructive",
      karar: null,
      kaynak: null,
    } as unknown as Izin;
    render(<IzinKarti izin={izin} ajan="claude" etkin={false} />);

    expect(screen.getByRole("group").getAttribute("aria-label")).toBe(
      "Claude, telefonunda WhatsApp içinde bir yere dokunmak istiyor",
    );
    expect(screen.getByText("Gönder")).toBeTruthy();
  });
});
