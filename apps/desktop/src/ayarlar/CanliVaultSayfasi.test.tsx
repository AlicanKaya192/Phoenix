import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ACIK_AYAR, SahteVault } from "../vault/sahteVault";
import { CanliVaultSayfasi } from "./CanliVaultSayfasi";

const KULLAN = "Vault'u kullan";
const OKU = "Ajanlar vault'u okuyabilsin";
const KABUK = "Komut çalıştırabilen ajan da vault'u okuyabilsin";
const YAZ = "Ajanlar vault'a yazabilsin";

function ac(vault: SahteVault, klasorSec = vi.fn(async (): Promise<string | null> => null)) {
  const onVaultAc = vi.fn();
  render(<CanliVaultSayfasi cekirdek={vault} klasorSec={klasorSec} onVaultAc={onVaultAc} />);
  return { onVaultAc };
}

const anahtar = (ad: string) => screen.findByRole<HTMLButtonElement>("switch", { name: ad });
const acikMi = async (ad: string) => (await anahtar(ad)).getAttribute("aria-checked") === "true";
const cevir = async (ad: string) => userEvent.click(await anahtar(ad));

describe("the vault's settings", () => {
  it("start off, and nothing for agents can be turned on before the vault", async () => {
    const vault = new SahteVault();
    vault.ayar = { ...ACIK_AYAR, on: false };
    ac(vault);

    for (const ad of [KULLAN, OKU, KABUK, YAZ]) {
      expect(await acikMi(ad)).toBe(false);
    }
    for (const ad of [OKU, KABUK, YAZ]) {
      expect((await anahtar(ad)).disabled).toBe(true);
    }
    expect(screen.queryByRole("button", { name: "Vault'u aç" })).toBeNull();
    expect(screen.queryByText("Çöp kutusu")).toBeNull();
  });

  it("look for secrets until the user wants it no more", async () => {
    const vault = new SahteVault();
    ac(vault);
    expect(await acikMi("Sır tarayıcısı")).toBe(true);

    await cevir("Sır tarayıcısı");

    await waitFor(() => expect(vault.ayar).toEqual({ ...ACIK_AYAR, keeps_secrets: true }));
    expect(await screen.findByText("Gevşetildi")).toBeTruthy();
    expect(await acikMi("Sır tarayıcısı")).toBe(false);
  });

  it("turn on one by one, each for itself", async () => {
    const vault = new SahteVault();
    vault.ayar = { ...ACIK_AYAR, on: false };
    const { onVaultAc } = ac(vault);

    await cevir(KULLAN);
    await waitFor(async () => expect((await anahtar(OKU)).disabled).toBe(false));
    expect(vault.ayar).toEqual(ACIK_AYAR);
    expect((await anahtar(YAZ)).disabled).toBe(true);

    await cevir(OKU);
    await waitFor(async () => expect((await anahtar(YAZ)).disabled).toBe(false));
    expect(vault.ayar).toEqual({ ...ACIK_AYAR, agents_read: true });

    await userEvent.click(screen.getByRole("button", { name: "Vault'u aç" }));
    expect(onVaultAc).toHaveBeenCalled();
  });

  it("take writing and commands away together with reading, for good", async () => {
    const vault = new SahteVault();
    vault.ayar = { ...ACIK_AYAR, agents_read: true, shell_agents_read: true, agents_write: true };
    ac(vault);
    await cevir(OKU);

    await waitFor(() => expect(vault.ayar).toEqual(ACIK_AYAR));
  });

  it("offer nothing about other devices", async () => {
    ac(new SahteVault());
    await anahtar(KULLAN);

    expect(screen.queryByText("Aktarım ve eşitleme")).toBeNull();
  });

  it("say in plain words why a folder cannot be the vault, and keep the old one", async () => {
    const vault = new SahteVault();
    ac(
      vault,
      vi.fn(async () => "C:/ev"),
    );
    const konum = await screen.findByRole("button", { name: /^Konum: C:\/ev\/Phoenix\/vault/ });
    vault.hata = "invalid_request";
    await userEvent.click(konum);

    expect(await screen.findByText(/Ana klasörün kendisi/)).toBeTruthy();
    expect(vault.ayar.folder).toBeNull();
  });

  it("send a picked folder, and nothing when the user cancels", async () => {
    const vault = new SahteVault();
    const klasorSec = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValue("D:/notlar");
    ac(vault, klasorSec);
    const konum = await screen.findByRole("button", { name: /^Konum:/ });
    await userEvent.click(konum);
    expect(vault.gonderilen("set_vault_settings")).toEqual([]);
    await userEvent.click(konum);

    await waitFor(() => expect(vault.ayar.folder).toBe("D:/notlar"));
  });

  it("show the core's settings, not a choice it refused", async () => {
    const vault = new SahteVault();
    ac(vault);
    await anahtar(OKU);
    vault.hata = "internal";
    await cevir(OKU);

    expect(await screen.findByText(/refused by the core/)).toBeTruthy();
    expect(await acikMi(OKU)).toBe(false);
  });

  it("list what was removed or written over and bring it back", async () => {
    const vault = new SahteVault();
    vault.cop.push(
      { id: "2", path: "kararlar/plan.md", at_ms: Date.now(), reason: "overwritten" },
      { id: "1", path: "fikir.md", at_ms: Date.now(), reason: "removed" },
    );
    ac(vault);
    await userEvent.click(await screen.findByRole("button", { name: /Çöp kutusu/ }));

    expect(await screen.findByText(/^kararlar · üzerine yazıldı/)).toBeTruthy();
    expect(screen.getByText(/^silindi/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Geri getir: fikir/ }));
    expect(await screen.findByText("“fikir” geri geldi.")).toBeTruthy();
    expect(vault.gonderilen("restore_vault_version")[0]?.params).toEqual({ id: "1" });

    await userEvent.click(screen.getByRole("button", { name: "Vault" }));
    expect(await anahtar(KULLAN)).toBeTruthy();
  });

  it("empty the trash for good, one version or all of them, and only when asked twice", async () => {
    const vault = new SahteVault();
    for (const id of ["3", "2", "1"]) {
      vault.cop.push({ id, path: `not ${id}.md`, at_ms: Date.now(), reason: "removed" });
    }
    const silinen = () => vault.gonderilen("delete_vault_versions").map(({ params }) => params.ids);
    ac(vault);
    await userEvent.click(await screen.findByRole("button", { name: /Çöp kutusu/ }));

    await userEvent.click(await screen.findByRole("button", { name: /^Kalıcı olarak sil: not 2/ }));
    expect(screen.getByRole("alertdialog").textContent).toContain("“not 2”");
    expect(document.activeElement?.textContent).toBe("İptal");
    await userEvent.click(screen.getByRole("button", { name: "İptal" }));
    expect(silinen()).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: /^Kalıcı olarak sil: not 2/ }));
    await userEvent.click(screen.getByRole("button", { name: "Kalıcı olarak sil" }));
    expect(await screen.findByText("Kalıcı olarak silindi: 1.")).toBeTruthy();
    expect(screen.queryByText("not 2")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Çöp kutusunu boşalt" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("2 sürümün");
    await userEvent.click(screen.getByRole("button", { name: "Kalıcı olarak sil" }));
    expect(await screen.findByText("Çöp kutusu boş.")).toBeTruthy();
    expect(silinen()).toEqual([["2"], ["3", "1"]]);
    expect(screen.queryByRole("button", { name: "Çöp kutusunu boşalt" })).toBeNull();
  });

  it("make a vault of Obsidian's their own, closed to agents, and let go of it again", async () => {
    const vault = new SahteVault();
    vault.ayar = { ...ACIK_AYAR, on: false, agents_read: true, agents_write: true };
    vault.obsidian = ["C:/ev/Notlarım", "C:/ev/İş"];
    ac(vault);

    await userEvent.click(await screen.findByRole("button", { name: "Bağla: Notlarım" }));

    const kes = await screen.findByRole("button", { name: "Bağlantıyı kes: Notlarım" });
    expect(vault.ayar).toEqual({ ...ACIK_AYAR, folder: "C:/ev/Notlarım" });
    expect(screen.getByRole("button", { name: "Bağla: İş" })).toBeTruthy();

    await userEvent.click(kes);

    expect(await screen.findByRole("button", { name: "Bağla: Notlarım" })).toBeTruthy();
    expect(vault.ayar).toEqual(ACIK_AYAR);
  });

  it("say that no vault of Obsidian's was found, and take a folder the user picks", async () => {
    const vault = new SahteVault();
    ac(
      vault,
      vi.fn(async () => "C:/ev/Notlarım"),
    );
    expect(await screen.findByText(/^Bu bilgisayarda Obsidian vault'u bulunamadı/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));

    await waitFor(() => expect(vault.ayar.folder).toBe("C:/ev/Notlarım"));
  });
});
