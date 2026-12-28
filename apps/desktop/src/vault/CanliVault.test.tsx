import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Cikis } from "../ortak/cikis";
import { CanliVault } from "./CanliVault";
import { SahteVault } from "./sahteVault";

const KARAR = "kararlar/ADR-001 Rust.md";
const GUNLUK = "günlük/17 Aralık.md";
const GIZLI = "ghp_abcdefghijklmnopqrstuvwxyz0123456789";

const doluVault = () =>
  new SahteVault({
    [KARAR]: "# Rust ile yazılır\n\nBkz. [[17 Aralık]] ve [[Olmayan]].\n",
    [GUNLUK]: "Bugün [[ADR-001 Rust]] yazıldı.\n",
  });

function ac(vault: SahteVault) {
  const onSohbeteDon = vi.fn();
  const onAyarlar = vi.fn();
  const cikis: { current: Cikis | null } = { current: null };
  render(
    <CanliVault
      cekirdek={vault}
      onSohbeteDon={onSohbeteDon}
      onAyarlar={onAyarlar}
      cikis={cikis}
      simdi={() => new Date(2026, 11, 22)}
    />,
  );
  return { onSohbeteDon, onAyarlar, cikis };
}

const bas = (ad: string | RegExp) => userEvent.click(screen.getByRole("button", { name: ad }));
/** In the list, which a window as narrow as the tests' hides while the map is open. */
async function agacta(ad: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole("button", { name: "Notlar" }));
  return screen.findByRole("treeitem", { name: ad });
}
const alan = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Not metni" });

async function notuAc(ad = "ADR-001 Rust.md"): Promise<void> {
  await userEvent.click(await agacta(ad));
  await screen.findByRole("button", { name: "Düzenle" });
}

/** Opens the note's editor and writes over the text. */
async function yaz(metin: string): Promise<void> {
  await bas("Düzenle");
  await userEvent.clear(alan());
  await userEvent.click(alan());
  await userEvent.paste(metin);
}

/** What the window does when the user comes back to it: it looks at the folder again. */
const odaklan = () => act(async () => void window.dispatchEvent(new Event("focus")));

describe("the vault that cannot be shown", () => {
  it("says it is off and leads to its settings, without listing anything", async () => {
    const vault = doluVault();
    vault.hata = "vault_off";
    const { onAyarlar } = ac(vault);

    expect(await screen.findByRole("heading", { name: "Vault kapalı" })).toBeTruthy();
    expect(screen.queryByRole("tree")).toBeNull();
    await bas("Vault ayarlarını aç");
    expect(onAyarlar).toHaveBeenCalled();
  });

  it("says the folder cannot be read and reads it once it is back", async () => {
    const vault = doluVault();
    vault.hata = "vault_unavailable";
    ac(vault);

    expect(await screen.findByRole("heading", { name: "Vault klasörü okunamadı" })).toBeTruthy();
    vault.hata = null;
    await bas("Yeniden dene");
    expect(await agacta("ADR-001 Rust.md")).toBeTruthy();
  });

  it("is not left blank when the first look fails for another reason", async () => {
    const vault = doluVault();
    vault.hata = "internal";
    ac(vault);

    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });

  it("closes the notes when it is turned off meanwhile", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();

    vault.hata = "vault_off";
    await odaklan();

    expect(screen.queryByText("Rust ile yazılır")).toBeNull();
    expect(screen.getByRole("heading", { name: "Vault kapalı" })).toBeTruthy();
  });

  it("invites to the first note while it is empty", async () => {
    ac(new SahteVault());

    expect(await screen.findByRole("heading", { name: "Vault boş" })).toBeTruthy();
    expect(screen.getByText("Henüz not yok")).toBeTruthy();
  });

  it("tells how many files it leaves out, and why", async () => {
    const vault = doluVault();
    vault.disarida = 3;
    ac(vault);

    expect(await screen.findByText(/^3 öge gösterilmiyor/)).toBeTruthy();
  });
});

describe("reading", () => {
  it("opens a note, follows its links and lists what links to it", async () => {
    ac(doluVault());
    await notuAc();

    expect(screen.getByRole("heading", { name: "Rust ile yazılır" })).toBeTruthy();
    expect(screen.getByText("17 Aralık 2026")).toBeTruthy();
    const baglananlar = within(screen.getByRole("region", { name: "Bu nota bağlananlar" }));
    expect(baglananlar.getByRole("button", { name: "17 Aralık" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Olmayan" })).toBeNull();

    const metin = within(screen.getByRole("article"));
    await userEvent.click(metin.getByRole("button", { name: "17 Aralık" }));

    expect(await screen.findByRole("heading", { name: "17 Aralık" })).toBeTruthy();
    expect((await agacta("17 Aralık.md")).getAttribute("aria-selected")).toBe("true");
  });

  it("names the agent that wrote the note", async () => {
    const vault = doluVault();
    vault.ekler = {
      author: { agent: "claude", session_id: "s-7", written_at: "2026-12-22T14:05:09Z" },
    };
    ac(vault);
    await notuAc();

    expect(screen.getByText("Claude yazdı")).toBeTruthy();
  });

  it("shows what another program changed", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();

    vault.disaridanYaz(KARAR, "# Başka başlık\n");
    vault.disaridanYaz("yeni gelen.md", "x");
    await odaklan();

    expect(await screen.findByRole("heading", { name: "Başka başlık" })).toBeTruthy();
    expect(await agacta("yeni gelen.md")).toBeTruthy();
  });

  it("says so when the open note is gone", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();

    vault.dosyalar.delete(KARAR);
    await odaklan();

    expect(await screen.findByText(/Bu not artık yok/)).toBeTruthy();
  });

  it("finds words from the keyboard and opens the first result with Enter", async () => {
    ac(doluVault());
    await agacta("ADR-001 Rust.md");

    await userEvent.keyboard("{Control>}o{/Control}");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Notlarda ara" }));
    await userEvent.keyboard("Bugün");
    expect(await screen.findByText("1 sonuç")).toBeTruthy();
    await userEvent.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { name: "17 Aralık" })).toBeTruthy();
    await userEvent.type(screen.getByRole("textbox", { name: "Notlarda ara" }), "yokböyle");
    expect(await screen.findByText(/hiçbir notta yok/)).toBeTruthy();
  });

  it("walks the tree with the arrows and closes a folder", async () => {
    ac(doluVault());
    const klasor = await agacta("günlük");

    await userEvent.click(klasor);
    expect(screen.queryByRole("treeitem", { name: "17 Aralık.md" })).toBeNull();
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("17 Aralık.md");
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement?.textContent).toBe("günlük");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.queryByRole("treeitem", { name: "17 Aralık.md" })).toBeNull();
  });
});

describe("writing", () => {
  it("saves with Ctrl+S, on the version it was opened with", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("# Yeni metin\n");
    await userEvent.keyboard("{Control>}s{/Control}");

    expect(await screen.findByRole("heading", { name: "Yeni metin" })).toBeTruthy();
    expect(vault.gonderilen("write_vault_note").map((istek) => istek.params)).toEqual([
      { path: KARAR, text: "# Yeni metin\n", based_on: "1" },
    ]);
  });

  it("keeps the text being written when the file changes, and still names the old version", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("benimki");
    vault.disaridanYaz(KARAR, "onlarınki");
    await odaklan();

    expect(alan().value).toBe("benimki");
    await bas("Kaydet");
    expect(vault.gonderilen("write_vault_note")[0]?.params.based_on).toBe("1");
  });

  it("tells where both versions are when someone else was quicker", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("benimki");
    const benim = "kararlar/ADR-001 Rust (2).md";
    vault.yazim = { outcome: "kept_both", path: benim, version: "1", theirs: KARAR };
    await bas("Kaydet");

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain(KARAR);
    expect(uyari.textContent).toContain(benim);
    expect((await agacta("ADR-001 Rust (2).md")).getAttribute("aria-selected")).toBe("true");
  });

  it("says which line holds a secret without repeating it, and keeps the text to be mended", async () => {
    const gunluk = [vi.spyOn(console, "error"), vi.spyOn(console, "log")];
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz(`bir\n${GIZLI}\n`);
    vault.yazim = { outcome: "holds_secret", line: 2 };
    await bas("Kaydet");

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain("2. satırda");
    expect(uyari.textContent).not.toContain(GIZLI);
    expect(alan().value).toContain(GIZLI);
    expect(gunluk.flatMap((bu) => bu.mock.calls).join()).not.toContain(GIZLI);
    vi.restoreAllMocks();
  });

  it("does not let a note with a hidden secret be edited here", async () => {
    const vault = doluVault();
    vault.ekler = { secret_line: 4 };
    ac(vault);
    await notuAc();

    expect(screen.getByRole("alert").textContent).toContain("4. satırında");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Düzenle" }).disabled).toBe(true);
  });

  it("does not lose changes to another note, to the chat or to where the window goes", async () => {
    const vault = doluVault();
    const { onSohbeteDon, onAyarlar, cikis } = ac(vault);
    await notuAc();
    await yaz("yarım");

    await userEvent.click(await agacta("17 Aralık.md"));
    expect(alan().value).toBe("yarım");
    expect(screen.getByRole("alert").textContent).toContain("Kaydedilmemiş");
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Kapat" }));

    await userEvent.click(screen.getAllByRole("button", { name: "Sohbete dön" })[0] as Element);
    act(() => cikis.current?.(onAyarlar));
    expect(onSohbeteDon).not.toHaveBeenCalled();
    expect(onAyarlar).not.toHaveBeenCalled();

    await bas("Değişiklikleri bırak");
    expect(onAyarlar).toHaveBeenCalled();
    expect(vault.gonderilen("write_vault_note")).toEqual([]);
  });

  it("saves first and then goes where the user was going", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("bitti");
    await userEvent.click(await agacta("17 Aralık.md"));
    const uyari = within(screen.getByRole("alert"));
    await userEvent.click(uyari.getByRole("button", { name: "Kaydet" }));

    expect(await screen.findByRole("heading", { name: "17 Aralık" })).toBeTruthy();
    expect(vault.dosyalar.get(KARAR)?.metin).toBe("bitti");
  });

  it("stays to tell about two copies even when the user was leaving", async () => {
    const vault = doluVault();
    const { onSohbeteDon } = ac(vault);
    await notuAc();
    await yaz("benimki");
    await userEvent.click(screen.getAllByRole("button", { name: "Sohbete dön" })[0] as Element);
    vault.yazim = { outcome: "kept_both", path: "k (2).md", version: "1", theirs: KARAR };
    await userEvent.click(
      within(screen.getByRole("alert")).getByRole("button", { name: "Kaydet" }),
    );

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("k (2).md"));
    expect(onSohbeteDon).not.toHaveBeenCalled();
  });

  it("stays with the changes when saving on the way out is refused", async () => {
    const vault = doluVault();
    const { onSohbeteDon } = ac(vault);
    await notuAc();
    await yaz("büyük");
    await userEvent.click(screen.getAllByRole("button", { name: "Sohbete dön" })[0] as Element);
    vault.yazim = { outcome: "too_large" };
    await userEvent.click(
      within(screen.getByRole("alert")).getByRole("button", { name: "Kaydet" }),
    );

    expect((await screen.findByRole("alert")).textContent).toContain("1 MB");
    expect(onSohbeteDon).not.toHaveBeenCalled();
    expect(alan().value).toBe("büyük");
  });

  it("makes a new note beside the open one and goes on writing it", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await bas("Yeni not");
    await userEvent.keyboard("ADR-002 Tauri{Enter}");

    expect(await screen.findByRole("textbox", { name: "Not metni" })).toBeTruthy();
    expect(alan().value).toBe("# ADR-002 Tauri\n\n");
    expect(vault.gonderilen("write_vault_note")[0]?.params).toEqual({
      path: "kararlar/ADR-002 Tauri.md",
      text: "# ADR-002 Tauri\n\n",
      based_on: null,
    });
  });

  it("keeps the form and says why a name cannot be used", async () => {
    const vault = doluVault();
    ac(vault);
    await agacta("17 Aralık.md");
    await bas("Yeni not");
    vault.yazim = { outcome: "invalid_name" };
    await userEvent.keyboard("CON{Enter}");

    expect((await screen.findByRole("alert")).textContent).toContain("CON");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Notun adı" }).value).toBe("CON");
  });

  it("opens the note that already has the name instead of writing a second one", async () => {
    const vault = doluVault();
    ac(vault);
    await agacta("17 Aralık.md");
    await bas("Yeni not");
    await userEvent.keyboard("günlük/17 Aralık{Enter}");

    expect(await screen.findByRole("heading", { name: "17 Aralık" })).toBeTruthy();
    expect(vault.gonderilen("write_vault_note")).toEqual([]);
  });

  it("says what the core answers when something else goes wrong", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("metin");
    vault.hata = "internal";
    await bas("Kaydet");

    expect((await screen.findByRole("alert")).textContent).toContain("refused by the core");
    expect(alan().value).toBe("metin");
  });
});

describe("removing", () => {
  it("moves the note to the trash and brings it back at once", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await bas("Çöp kutusuna taşı");

    expect(await screen.findByText("“ADR-001 Rust” çöp kutusuna taşındı.")).toBeTruthy();
    expect(vault.gonderilen("remove_vault_note")[0]?.params).toEqual({ path: KARAR, version: "1" });
    expect(screen.queryByRole("treeitem", { name: "ADR-001 Rust.md" })).toBeNull();

    await bas("Geri getir");
    expect(await screen.findByRole("heading", { name: "Rust ile yazılır" })).toBeTruthy();
  });

  it("leaves a note alone that changed after it was shown", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    vault.disaridanYaz(KARAR, "yeni hâli");
    await bas("Çöp kutusuna taşı");

    expect((await screen.findByRole("alert")).textContent).toContain("bu yüzden taşınmadı");
    expect(vault.dosyalar.has(KARAR)).toBe(true);
  });

  const sagTikla = async (ad: string) =>
    userEvent.pointer({ keys: "[MouseRight]", target: await agacta(ad) });
  const menuden = (ad: string) => userEvent.click(screen.getByRole("menuitem", { name: ad }));

  it("removes a note from the list with the right button, and the open one stays", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await sagTikla("17 Aralık.md");
    // In the list, whatever is wider than it would be cut off.
    expect(screen.getByRole("menu").parentElement).toBe(document.body);
    await menuden("Çöp kutusuna taşı");

    expect(await screen.findByText("“17 Aralık” çöp kutusuna taşındı.")).toBeTruthy();
    expect([...vault.dosyalar.keys()]).toEqual([KARAR]);
    expect(screen.getByRole("heading", { name: "Rust ile yazılır" })).toBeTruthy();
  });

  it("leads from what was removed to the trash, and back to the notes", async () => {
    const vault = doluVault();
    ac(vault);
    await sagTikla("17 Aralık.md");
    await menuden("Çöp kutusuna taşı");
    await screen.findByText("“17 Aralık” çöp kutusuna taşındı.");
    await userEvent.click(screen.getAllByRole("button", { name: "Çöp kutusu" })[1] as Element);

    await userEvent.click(await screen.findByRole("button", { name: /^Geri getir: 17 Aralık/ }));
    expect(await screen.findByText("“17 Aralık” geri geldi.")).toBeTruthy();
    expect(vault.dosyalar.has(GUNLUK)).toBe(true);
    await notuAc();
    expect(screen.queryByRole("region", { name: "Çöp kutusu" })).toBeNull();
    // The bin above the list opens it as well, and closes it.
    await bas("Çöp kutusu");
    expect(await screen.findByRole("region", { name: "Çöp kutusu" })).toBeTruthy();
    await bas("Çöp kutusu");
    expect(screen.getByRole("heading", { name: "Rust ile yazılır" })).toBeTruthy();
  });

  it("removes a whole folder with the Delete key and brings all of it back", async () => {
    const vault = doluVault();
    vault.disaridanYaz("günlük/18 Aralık.md", "Ertesi gün.");
    ac(vault);
    const klasor = await agacta("günlük");
    act(() => klasor.focus());
    await userEvent.keyboard("{Delete}");

    expect(
      await screen.findByText("“günlük” klasörü ve içindeki 2 not çöp kutusuna taşındı."),
    ).toBeTruthy();
    expect([...vault.dosyalar.keys()]).toEqual([KARAR]);

    await bas("Geri getir");
    expect(await agacta("18 Aralık.md")).toBeTruthy();
    expect(vault.dosyalar.has(GUNLUK)).toBe(true);
  });

  it("says that a folder stays with the files that are no notes", async () => {
    const vault = doluVault();
    vault.dolular.add("kararlar");
    ac(vault);
    await sagTikla("kararlar");
    await menuden("Çöp kutusuna taşı");

    expect(
      await screen.findByText(/not olmayan dosyalar var, bu yüzden yerinde kaldı/),
    ).toBeTruthy();
  });

  it("asks about unsaved changes before the note they are in goes", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await yaz("yarım");
    await sagTikla("ADR-001 Rust.md");
    await menuden("Çöp kutusuna taşı");

    expect(vault.dosyalar.has(KARAR)).toBe(true);
    await bas("Değişiklikleri bırak");
    await waitFor(() => expect(vault.dosyalar.has(KARAR)).toBe(false));
  });
});

describe("the map beside the notes", () => {
  it("is what the vault opens on, with the ring first", async () => {
    ac(doluVault());
    const basili = async (ad: string) =>
      (await screen.findByRole("button", { name: ad })).getAttribute("aria-pressed");
    expect(await basili("Harita")).toBe("true");
    expect(await basili("Halka")).toBe("true");
  });

  it("opens a note chosen on it, and keeps unsaved changes from it", async () => {
    ac(doluVault());
    await notuAc();
    await yaz("yarım");
    await bas("Harita");
    await userEvent.click(await screen.findByRole("button", { name: /^17 Aralık/ }));
    await bas(/^Notu aç/);

    expect(alan().value).toBe("yarım");
    await bas("Değişiklikleri bırak");
    expect(await screen.findByRole("heading", { name: "17 Aralık" })).toBeTruthy();
  });

  it("writes who may shape the vault to the settings", async () => {
    const vault = doluVault();
    ac(vault);
    await notuAc();
    await bas("Ajanlar");

    await waitFor(() => expect(vault.ayar.structure).toBe("agents_propose"));
    expect(vault.ayar.agents_read).toBe(false);
  });
});
