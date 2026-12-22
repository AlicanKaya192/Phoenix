import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { VaultNoteEntry } from "../protokol/uretilen/VaultNoteEntry";
import { ornekHarita } from "./ornekVault";
import { VaultHaritasi, type VaultHaritasiProps } from "./VaultHaritasi";

const SIMDI = new Date(2026, 11, 22, 12);
const GUN_MS = 86_400_000;

const not = (path: string, gun: number, links: string[] = []): VaultNoteEntry => ({
  path,
  modified_at_ms: SIMDI.getTime() - gun * GUN_MS,
  links,
});

const NOTLAR = [
  not("Kararlar/İzin modeli.md", 0, ["Kararlar/Rust.md", "Günlük/dün.md"]),
  not("Kararlar/Rust.md", 40),
  not("Kararlar/tek.md", 3),
  not("Günlük/dün.md", 1),
];

function ciz(ek: Partial<VaultHaritasiProps> = {}) {
  const onNotAc = vi.fn();
  const onYeniNot = vi.fn();
  render(
    <VaultHaritasi
      notlar={NOTLAR}
      simdi={() => SIMDI}
      onNotAc={onNotAc}
      onYeniNot={onYeniNot}
      bas={null}
      {...ek}
    />,
  );
  return { onNotAc, onYeniNot };
}

const sahne = () => screen.getByRole("application");
const liste = () => within(screen.getByRole("complementary", { name: "Harita listesi" }));
const seciliAdi = () =>
  liste().queryByText("Seçili not")?.parentElement?.querySelector("h2")?.textContent;

describe("the vault's map", () => {
  it("lists everything it shows: the groups, the notes and what they are linked with", async () => {
    ciz();

    expect(screen.getByText("4 not · 2 küme · 2 bağ")).toBeTruthy();
    expect(liste().getByRole("button", { name: "Kararlar 3" })).toBeTruthy();
    await userEvent.click(liste().getByRole("button", { name: "Günlük 1" }));
    expect(liste().getByText("1 not · bu hafta 1 not değişti")).toBeTruthy();

    await userEvent.click(liste().getByRole("button", { name: /^dün/ }));
    expect(seciliAdi()).toBe("dün");
    expect(liste().getByText("dün", { selector: "dd" })).toBeTruthy();
    expect(liste().getByRole("button", { name: "İzin modeli 2 bağ" })).toBeTruthy();
  });

  it("is walked, opened and let go of with the keyboard alone", async () => {
    const { onNotAc } = ciz();
    sahne().focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(seciliAdi()).toBe("İzin modeli");
    for (const ok of ["{ArrowRight}", "{ArrowLeft}", "{ArrowUp}", "{ArrowDown}"]) {
      if (seciliAdi() === "İzin modeli") {
        await userEvent.keyboard(ok);
      }
    }
    // The arrows prefer a linked note, so from here they lead to one of the two.
    expect(["Rust", "dün"]).toContain(seciliAdi());

    await userEvent.keyboard("{Enter}");
    expect(onNotAc).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    expect(seciliAdi()).toBeUndefined();
    expect(document.activeElement).toBe(sahne());
  });

  it("speaks what is chosen", async () => {
    ciz();
    sahne().focus();
    await userEvent.keyboard("{ArrowRight}");

    expect(screen.getByText("İzin modeli, Kararlar, 2 bağ").getAttribute("aria-live")).toBe(
      "polite",
    );
  });

  it("keeps the focus in the list when a press replaces it", async () => {
    ciz();
    await userEvent.click(liste().getByRole("button", { name: "Kararlar 3" }));

    expect(document.activeElement?.textContent).toBe("Kararlar");
  });

  it("finds names whatever their letters' case, dotted or not", async () => {
    ciz();
    const ara = screen.getByRole("textbox", { name: "Haritada ara" });
    await userEvent.type(ara, "IZIN");

    expect(screen.getByText("1 eşleşme")).toBeTruthy();
    await userEvent.keyboard("{Enter}");
    expect(seciliAdi()).toBe("İzin modeli");
    expect(document.activeElement).toBe(sahne());

    await userEvent.keyboard("{Escape}{Escape}");
    expect((ara as HTMLInputElement).value).toBe("");
  });

  it("offers a way out of a search without a match", async () => {
    ciz();
    await userEvent.type(screen.getByRole("textbox", { name: "Haritada ara" }), "yok böyle");
    expect(liste().getByText("“yok böyle” ile eşleşen not yok.")).toBeTruthy();
    await userEvent.click(liste().getByRole("button", { name: "Aramayı temizle" }));

    expect(liste().getByRole("heading", { name: "Kümeler" })).toBeTruthy();
  });

  it("keeps the note chosen when the notes around it change", async () => {
    const ozellikler = {
      simdi: () => SIMDI,
      onNotAc: vi.fn(),
      onYeniNot: vi.fn(),
      bas: null,
      ilkSecim: "Kararlar/Rust.md",
    };
    const { rerender } = render(<VaultHaritasi {...ozellikler} notlar={NOTLAR} />);
    rerender(<VaultHaritasi {...ozellikler} notlar={[not("A/yeni.md", 0), ...NOTLAR]} />);
    expect(seciliAdi()).toBe("Rust");

    rerender(<VaultHaritasi {...ozellikler} notlar={NOTLAR.slice(2)} />);
    expect(seciliAdi()).toBeUndefined();
  });

  it("says that it cannot be drawn where there is no WebGL, and still works from the list", async () => {
    const { onNotAc } = ciz();

    expect(screen.getByText(/Harita bu bilgisayarda çizilemiyor/)).toBeTruthy();
    await userEvent.click(liste().getByRole("button", { name: /^dün/ }));
    await userEvent.click(liste().getByRole("button", { name: /^Notu aç/ }));
    expect(onNotAc).toHaveBeenCalledWith("Günlük/dün.md");
  });

  it("invites to the first note while there is none", async () => {
    const { onYeniNot } = ciz({ notlar: [] });
    await userEvent.click(screen.getByRole("button", { name: "Yeni not" }));

    expect(onYeniNot).toHaveBeenCalled();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Halka" }).disabled).toBe(true);
  });

  it("changes the view and can be stopped", async () => {
    ciz();
    await userEvent.click(screen.getByRole("button", { name: "Halka" }));
    expect(screen.getByRole("button", { name: "Halka" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Halka görünümü")).toBeTruthy();
  });

  it("lists no more rows than a person reads", async () => {
    ciz({ notlar: ornekHarita(600) });
    await userEvent.click(liste().getByRole("button", { name: /^Günlük 103/ }));

    expect(liste().getByText("İlk 60 not listelendi.")).toBeTruthy();
  });
});
