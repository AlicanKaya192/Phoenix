import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GenelSayfasi } from "../ayarlar/GenelSayfasi";
import { DILLER, DilBaglami } from "../dil/dil";
import { KayitSaglayici } from "./KayitSaglayici";
import { KayitSorusu } from "./KayitSorusu";
import { kayitliTercih, tercihiKaydet } from "./kayitTercihi";
import { ceviriler } from "./metinler";

beforeEach(() => localStorage.clear());

describe("the question whether a new chat is kept", () => {
  it("shows the answer so far and takes another", async () => {
    const onSec = vi.fn();
    render(<KayitSorusu secili={true} ajan="claude" bekliyor={false} onSec={onSec} />);
    const evet = screen.getByRole("button", { name: "Evet, kaydet" });
    const hayir = screen.getByRole("button", { name: "Hayır, kaydetme" });
    expect(evet.getAttribute("aria-pressed")).toBe("true");
    expect(hayir.getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(document.body);

    await userEvent.click(hayir);

    expect(onSec).toHaveBeenLastCalledWith(false);
  });

  it("takes the focus and says so when the message waits for it", () => {
    render(<KayitSorusu secili={null} ajan="claude" bekliyor onSec={() => {}} />);

    expect(screen.getByRole("alert").textContent).toBe("Mesajın gitmeden önce bunu seç.");
    expect(document.activeElement?.textContent).toBe("Evet, kaydet");
  });

  it("says what Phoenix cannot turn off", () => {
    render(<KayitSorusu secili={false} ajan="gemini" bekliyor={false} onSec={() => {}} />);

    expect(screen.getByText(/^Gemini kendi klasöründe/)).toBeTruthy();
  });

  it("speaks every language", () => {
    for (const dil of DILLER) {
      render(
        <DilBaglami value={dil}>
          <KayitSorusu secili={null} ajan="claude" bekliyor={false} onSec={() => {}} />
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
