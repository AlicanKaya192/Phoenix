import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GenelSayfasi } from "../ayarlar/GenelSayfasi";
import { DILLER, DilBaglami } from "../dil/dil";
import { KayitSaglayici } from "./KayitSaglayici";
import { KayitSorusu } from "./KayitSorusu";
import { kayitliTercih, tercihiKaydet } from "./kayitTercihi";
import { ceviriler } from "./metinler";
import { notCevabi } from "./notCevabi";

beforeEach(() => localStorage.clear());

describe("the question whether a new chat gets a note", () => {
  it("shows the answer so far and takes another", async () => {
    const onSec = vi.fn();
    render(<KayitSorusu secili={true} acilacakVault={null} bekliyor={false} onSec={onSec} />);
    const evet = screen.getByRole("button", { name: "Evet, kaydet" });
    const hayir = screen.getByRole("button", { name: "Hayır, kaydetme" });
    expect(evet.getAttribute("aria-pressed")).toBe("true");
    expect(hayir.getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(document.body);

    await userEvent.click(hayir);

    expect(onSec).toHaveBeenLastCalledWith(false);
  });

  it("takes the focus and says so when the message waits for it", () => {
    render(<KayitSorusu secili={null} acilacakVault={null} bekliyor onSec={() => {}} />);

    expect(screen.getByRole("alert").textContent).toBe("Mesajın gitmeden önce bunu seç.");
    expect(document.activeElement?.textContent).toBe("Evet, kaydet");
  });

  it("says where a yes turns the vault on, and asks nothing else", () => {
    render(
      <KayitSorusu
        secili={null}
        bekliyor={false}
        acilacakVault="C:/ev/Phoenix/vault"
        onSec={() => {}}
      />,
    );

    expect(screen.getByText(/vault açılır.*C:\/ev\/Phoenix\/vault/)).toBeTruthy();
    expect(screen.getAllByRole("button").map((dugme) => dugme.textContent)).toEqual([
      "Evet, kaydet",
      "Hayır, kaydetme",
    ]);
  });

  it("tells the core how to write the note, in the user's words and by their clock", () => {
    const simdi = new Date(2026, 11, 23, 12);
    expect(notCevabi(false, ceviriler.tr, simdi)).toEqual({ answer: "no" });
    expect(notCevabi(true, ceviriler.tr, simdi)).toEqual({
      answer: "yes",
      style: {
        folder: "Sohbetler",
        user: "Sen",
        files: "Değişen dosyalar",
        utc_offset_minutes: -simdi.getTimezoneOffset(),
      },
    });
    for (const dil of DILLER) {
      // A folder's name every system keeps, and one line above the messages.
      expect(ceviriler[dil].klasor).toMatch(/^[\p{L}\p{N} ]+$/u);
      expect(ceviriler[dil].sen).not.toContain("\n");
    }
  });

  it("speaks every language", () => {
    for (const dil of DILLER) {
      render(
        <DilBaglami value={dil}>
          <KayitSorusu secili={null} acilacakVault={null} bekliyor={false} onSec={() => {}} />
        </DilBaglami>,
      );
      expect(screen.getByRole("group", { name: ceviriler[dil].soru })).toBeTruthy();
      cleanup();
    }
  });
});

describe("the answer given once for all", () => {
  it("asks until the user says otherwise, and from anything it cannot read", () => {
    expect(kayitliTercih()).toBe("sor");
    localStorage.setItem("phoenix.kayitTercihi", "belki");
    expect(kayitliTercih()).toBe("sor");
    tercihiKaydet("hic");
    expect(kayitliTercih()).toBe("hic");
  });

  it("is a row of the general settings", async () => {
    render(
      <KayitSaglayici ilkTercih="sor" kaydet={tercihiKaydet}>
        <GenelSayfasi
          acilistaBaslat={false}
          worktree={{ acik: false, onDegistir: () => {} }}
          tumu={false}
        />
      </KayitSaglayici>,
    );
    expect(screen.getByRole("button", { name: "Sor", pressed: true })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Hiç kaydetme" }));

    expect(screen.getByRole("button", { name: "Hiç kaydetme", pressed: true })).toBeTruthy();
    expect(kayitliTercih()).toBe("hic");
  });
});
