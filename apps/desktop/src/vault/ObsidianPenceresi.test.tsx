import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CanliVaultSayfasi } from "../ayarlar/CanliVaultSayfasi";
import { ACIK_AYAR, SahteVault } from "./sahteVault";

const NOTLAR = "C:\\Users\\a\\Kasam";
const ARSIV = "D:\\Arşiv";

async function pencereyiAc(vault: SahteVault, satir: string, secilen: string | null = null) {
  const klasorSec = vi.fn(async () => secilen);
  render(<CanliVaultSayfasi cekirdek={vault} klasorSec={klasorSec} />);
  await userEvent.click(await screen.findByRole("button", { name: new RegExp(`^${satir}`) }));
  return within(await screen.findByRole("dialog", { name: satir }));
}

const kutu = (pencere: ReturnType<typeof within>, ad: string) =>
  pencere.queryByText(ad)?.closest("div")?.querySelector("dd")?.textContent ?? null;

describe("carrying notes between Obsidian and the vault", () => {
  it("is offered only while the vault is on", async () => {
    const vault = new SahteVault();
    vault.ayar = { ...ACIK_AYAR, on: false };
    render(<CanliVaultSayfasi cekirdek={vault} />);
    await screen.findByRole("switch", { name: "Vault'u kullan" });

    expect(screen.queryByText("Obsidian'dan aktar")).toBeNull();
  });

  it("says what would come before anything is copied, then copies that", async () => {
    const vault = new SahteVault();
    vault.obsidian = [NOTLAR, ARSIV];
    vault.aktarimlar.set(NOTLAR, { notes: 1200, attachments: 3, folders: 4, same: 2 });
    const pencere = await pencereyiAc(vault, "Obsidian'dan aktar");
    const aktar = pencere.getByRole<HTMLButtonElement>("button", { name: "Aktar" });
    expect(aktar.disabled).toBe(true);

    await userEvent.click(await pencere.findByRole("radio", { name: /Kasam/ }));

    await waitFor(() => expect(kutu(pencere, "Notlar")).toBe("1.200"));
    expect(kutu(pencere, "Ek dosyalar")).toBe("3");
    expect(kutu(pencere, "Yeni klasörler")).toBe("4");
    expect(kutu(pencere, "Zaten aynı, kopyalanmaz")).toBe("2");
    expect(kutu(pencere, "Kopyalanamayan")).toBeNull();
    expect(vault.gonderilen("carry_vault")).toEqual([]);

    await userEvent.click(aktar);

    expect(await pencere.findByText("Aktarıldı")).toBeTruthy();
    expect(vault.gonderilen("carry_vault")).toEqual([
      { method: "carry_vault", params: { way: "in", folder: NOTLAR } },
    ]);
    expect(pencere.queryByRole("button", { name: "Aktar" })).toBeNull();
  });

  it("names the notes that stay because of a key in them", async () => {
    const vault = new SahteVault();
    vault.obsidian = [NOTLAR];
    vault.aktarimlar.set(NOTLAR, {
      notes: 1,
      with_secret: { count: 30, names: ["hesaplar.md"] },
    });
    const pencere = await pencereyiAc(vault, "Obsidian'dan aktar");
    await userEvent.click(await pencere.findByRole("radio"));

    expect(await pencere.findByText("hesaplar.md")).toBeTruthy();
    expect(pencere.getByText("Kopyalanmaz, yerinde kalır.")).toBeTruthy();
    expect(pencere.getByText("30")).toBeTruthy();
  });

  it("copies nothing when there is nothing new", async () => {
    const vault = new SahteVault();
    vault.obsidian = [NOTLAR];
    vault.aktarimlar.set(NOTLAR, { same: 9 });
    const pencere = await pencereyiAc(vault, "Obsidian'dan aktar");
    await userEvent.click(await pencere.findByRole("radio"));

    expect(await pencere.findByText("Kopyalanacak yeni bir şey yok.")).toBeTruthy();
    expect(pencere.getByRole<HTMLButtonElement>("button", { name: "Aktar" }).disabled).toBe(true);
  });

  it("goes out to a folder the user picks", async () => {
    const vault = new SahteVault();
    vault.aktarimlar.set(ARSIV, { notes: 2 });
    const pencere = await pencereyiAc(vault, "Obsidian'a aktar", ARSIV);
    await userEvent.click(pencere.getByRole("button", { name: "Klasör seç" }));
    await waitFor(() => expect(kutu(pencere, "Notlar")).toBe("2"));
    expect(pencere.getByText(/çalışan bir ajan bu kopyaları okuyabilir/)).toBeTruthy();
    await userEvent.click(pencere.getByRole("button", { name: "Aktar" }));

    await pencere.findByText("Aktarıldı");
    expect(vault.gonderilen("carry_vault")).toEqual([
      { method: "carry_vault", params: { way: "out", folder: ARSIV } },
    ]);
  });

  it("does not offer the vault itself", async () => {
    const vault = new SahteVault();
    vault.obsidian = ["c:\\ev\\Phoenix\\vault\\", NOTLAR];
    const pencere = await pencereyiAc(vault, "Obsidian'dan aktar");

    expect(await pencere.findAllByRole("radio")).toHaveLength(1);
  });

  it("says in plain words why a folder will not do", async () => {
    const vault = new SahteVault();
    vault.obsidian = [NOTLAR];
    const pencere = await pencereyiAc(vault, "Obsidian'dan aktar");
    const secenek = await pencere.findByRole("radio");
    vault.hata = "invalid_request";
    await userEvent.click(secenek);

    expect((await pencere.findByRole("alert")).textContent).toContain("Bu klasör olmaz");
    expect(pencere.getByRole<HTMLButtonElement>("button", { name: "Aktar" }).disabled).toBe(true);
  });
});
