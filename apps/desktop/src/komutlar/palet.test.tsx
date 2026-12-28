import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { MergeRequest } from "../protokol/uretilen/MergeRequest";
import { type KisayolKaydi, kisayollariKaydet } from "./kisayolAyari";
import {
  HAFIZA_ISTEK_SINIFI,
  ISTEK_SINIFI,
  istekSinifi,
  KOMUT_KIMLIKLERI,
  KOMUTLAR,
  type KomutKimligi,
  komutlariKaydet,
  komutTanimi,
  ONAY_EYLEMLERI,
  PALET_KOMUTLARI,
  type PaletKomutu,
} from "./komutlar";
import {
  BASLIK,
  BEKLEYEN_KARTLAR,
  durul,
  IKINCI,
  kenar,
  oturumuAc,
  type SahteCekirdek,
  uygulamayiAc,
  VAULT_NOTU,
  yazmaKutusu,
} from "./sahteUygulama";
import { type Kisayol, RAKAM } from "./tus";

beforeEach(() => localStorage.clear());

const palet = () => screen.queryByRole("dialog", { name: "Komut paleti" });
const alan = () => screen.getByRole("combobox", { name: "Komut ara" });
const satirlar = () =>
  within(screen.getByRole("dialog"))
    .queryAllByRole("option")
    .map((satir) => satir.querySelector(".pal-ad")?.textContent);
/** The palette's line with exactly this name. */
function satir(ad: string): HTMLElement {
  const bulunan = screen
    .getAllByRole("option")
    .find((aday) => aday.querySelector(".pal-ad")?.textContent === ad);
  if (!bulunan) {
    throw new Error(`the palette has no "${ad}"`);
  }
  return bulunan;
}
const secili = () =>
  screen.getByRole("option", { selected: true }).querySelector(".pal-ad")?.textContent;

const paletiAc = () => userEvent.keyboard("{Control>}{Shift>}P{/Shift}{/Control}");

describe("the palette", () => {
  it("opens with its shortcut, lists every command that fits and writes their keys", async () => {
    await uygulamayiAc();
    await paletiAc();

    expect(alan()).toBe(document.activeElement);
    expect(satirlar()).toContain("Yeni oturum");
    expect(satirlar()).not.toContain("Komut paleti");
    expect(satir("Yeni oturum").textContent).toContain("CtrlN");
  });

  it("finds a command in its own language, whatever the letters look like", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.type(alan(), "GORUNUM");
    expect(satirlar()).toEqual(["Görünüm"]);

    cleanup();
    await uygulamayiAc("de");
    await paletiAc();
    await userEvent.type(screen.getByRole("combobox", { name: "Befehle suchen" }), "tastenkurzel");
    expect(satirlar()).toEqual(["Tastenkürzel"]);
  });

  it("goes round with the arrows and runs the chosen command with Enter", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.type(alan(), "ayarlar");
    const [ilk, ikinci] = satirlar();
    const son = satirlar().at(-1);
    expect(secili()).toBe(ilk);
    await userEvent.keyboard("{ArrowUp}");
    expect(secili()).toBe(son);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(secili()).toBe(ikinci);

    await userEvent.clear(alan());
    await userEvent.type(alan(), "hakkında{Enter}");

    expect(palet()).toBeNull();
    expect(await screen.findByRole("heading", { name: "Hakkında" })).toBeTruthy();
  });

  it("starts at the first command again when the question changes", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await userEvent.type(alan(), "a");
    expect(secili()).toBe(satirlar()[0]);
  });

  it("gives the focus back with Escape, and with a press beside it", async () => {
    await uygulamayiAc();
    await oturumuAc();
    await userEvent.type(yazmaKutusu(), "yarım");
    await paletiAc();
    await userEvent.keyboard("{Escape}");
    expect(palet()).toBeNull();
    expect(document.activeElement).toBe(yazmaKutusu());
    expect(yazmaKutusu().value).toBe("yarım");

    const ayarlar = kenar().getByRole("button", { name: "Ayarlar" });
    ayarlar.focus();
    await paletiAc();
    await userEvent.click(document.querySelector(".pal-dim") as HTMLElement);
    expect(palet()).toBeNull();
    expect(document.activeElement).toBe(ayarlar);
  });

  it("gives the focus to the button of a menu that was open", async () => {
    await uygulamayiAc();
    const menu = screen.getByRole("button", { name: "Menü" });
    await userEvent.click(menu);
    await paletiAc();
    expect(screen.queryByRole("menu")).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(menu);
  });

  it("keeps the focus inside: Tab leads nowhere, and neither does a press on it", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.tab();
    expect(document.activeElement).toBe(alan());
    await userEvent.click(screen.getByText("Komutlar"));
    expect(document.activeElement).toBe(alan());
  });

  it("leaves Enter and the arrows to an input method that is composing", async () => {
    await uygulamayiAc();
    await paletiAc();
    const ilk = secili();
    fireEvent.keyDown(alan(), { key: "ArrowDown", isComposing: true });
    fireEvent.keyDown(alan(), { key: "Enter", isComposing: true });
    expect(secili()).toBe(ilk);
    expect(palet()).not.toBeNull();
  });

  it("says when nothing matches", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.type(alan(), "xyzq{Enter}");
    expect(screen.getByText("Eşleşen komut yok.")).toBeTruthy();
    expect(palet()).not.toBeNull();
  });

  it("opens over the settings and the control room too", async () => {
    await uygulamayiAc();
    await userEvent.keyboard("{Control>},{/Control}");
    await paletiAc();
    await userEvent.type(alan(), "Hakkında{Enter}");
    expect(await screen.findByRole("heading", { name: "Hakkında" })).toBeTruthy();
    // The page is another one now; the command still leads to its own.
    await userEvent.click(screen.getByRole("button", { name: "Genel" }));
    await paletiAc();
    await userEvent.type(alan(), "Hakkında{Enter}");
    expect(await screen.findByRole("heading", { name: "Hakkında" })).toBeTruthy();
  });
});

describe("a command that cannot run now", () => {
  it("is pale, says why, and does nothing", async () => {
    await uygulamayiAc();
    await paletiAc();
    await userEvent.type(alan(), "devret");

    expect(satir("Devret").getAttribute("aria-disabled")).toBe("true");
    expect(satir("Devret").textContent).toContain("Açık oturum yok");
    await userEvent.keyboard("{Enter}");
    await userEvent.click(satir("Devret"));
    expect(palet()).not.toBeNull();
  });

  it("comes to life while the palette is open", async () => {
    const cekirdek = await uygulamayiAc();
    await oturumuAc();
    cekirdek.yayinla("s-1", { type: "user_message", text: "başla" });
    await paletiAc();
    await userEvent.type(alan(), "listeden");
    expect(satir("Listeden kaldır").textContent).toContain("Ajan çalışırken yapılamaz");

    cekirdek.yayinla("s-1", { type: "turn_finished", is_error: false, context: null });

    expect(satir("Listeden kaldır").getAttribute("aria-disabled")).toBeNull();
  });

  it("asks to go back to the chat first from another screen", async () => {
    await uygulamayiAc();
    await userEvent.keyboard("{Control>},{/Control}");
    await paletiAc();
    await userEvent.type(alan(), "yeni oturum");
    expect(satir("Yeni oturum").textContent).toContain("Önce sohbete dön");
    await userEvent.clear(alan());
    await userEvent.type(alan(), "sohbete dön{Enter}");
    expect(yazmaKutusu()).toBeTruthy();
  });

  it("is not listed where it has no meaning", async () => {
    await uygulamayiAc();
    await oturumuAc();
    await durul();
    await paletiAc();
    await userEvent.type(alan(), "taşı");
    expect(satirlar()).toEqual(["Sohbeti Codex'e taşı", "Sohbeti Gemini'ye taşı"]);
  });
});

describe("in the vault", () => {
  const alani = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Not metni" });
  async function notuDuzenle(): Promise<void> {
    await userEvent.click(await kenar().findByRole("button", { name: "Vault" }));
    await userEvent.click(await screen.findByRole("button", { name: "Notlar" }));
    await userEvent.click(await screen.findByRole("treeitem", { name: `${VAULT_NOTU}.md` }));
    await userEvent.click(await screen.findByRole("button", { name: "Düzenle" }));
    await userEvent.type(alani(), "yarım");
  }

  it.each(["Sohbete dön", "Kontrol odası", "Ayarlar", "Hakkında"])(
    "%s asks about a text that is not saved, and then goes there",
    async (ad) => {
      const cekirdek = await uygulamayiAc();
      await notuDuzenle();
      await paletiAc();
      await userEvent.type(alan(), ad);
      await userEvent.click(satir(ad));

      expect(alani().value).toContain("yarım");
      expect(screen.getByRole("alert").textContent).toContain("Kaydedilmemiş");
      await userEvent.click(screen.getByRole("button", { name: "Değişiklikleri bırak" }));
      expect(screen.queryByRole("textbox", { name: "Not metni" })).toBeNull();
      expect(cekirdek.vault.gonderilen("write_vault_note")).toEqual([]);
    },
  );

  it("keeps the work of a session for the chat", async () => {
    await uygulamayiAc();
    await notuDuzenle();
    await paletiAc();
    await userEvent.type(alan(), "yeni oturum");
    expect(satir("Yeni oturum").textContent).toContain("Önce sohbete dön");
  });

  it("saves with Ctrl+S even where the user gave the keys to a command", async () => {
    kisayollariKaydet({ "ayar-hakkinda": { ctrl: true, alt: false, shift: false, tus: "s" } });
    const cekirdek = await uygulamayiAc();
    await notuDuzenle();
    await userEvent.keyboard("{Control>}s{/Control}");
    await durul();
    expect(cekirdek.vault.gonderilen("write_vault_note")).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Hakkında" })).toBeNull();
  });

  it("does nothing behind the palette", async () => {
    const cekirdek = await uygulamayiAc();
    await notuDuzenle();
    await paletiAc();
    await userEvent.keyboard("{Control>}s{/Control}");
    await userEvent.keyboard("{Control>}o{/Control}");
    await durul();
    expect(cekirdek.vault.gonderilen("write_vault_note")).toEqual([]);
    expect(document.activeElement).toBe(alan());
  });
});

/** Where the menus have each command. A command without a line here does not type check. */
const YERLER: Record<PaletKomutu, () => Promise<HTMLElement> | HTMLElement> = {
  "yeni-oturum": () => kenar().getByRole("button", { name: /^Yeni/ }),
  ara: () => kenar().getByRole("button", { name: /^Ara/ }),
  ayarlar: () => kenar().getByRole("button", { name: "Ayarlar" }),
  "klasor-sec": () => kenar().getByRole("button", { name: /Klasör seç/ }),
  "projesiz-oturum": () => screen.getByRole("button", { name: "Projesiz başla" }),
  "claude-oturumlari": () => ogesi("Menü", "Claude Code oturumlarını listele"),
  "kontrol-odasi": () => screen.getByRole("button", { name: "Kontrol odası" }),
  "sohbete-don": () => screen.getByRole("button", { name: "Sohbete dön" }),
  vault: () => kenar().getByRole("button", { name: "Vault" }),
  "duzen-1": () => screen.getByRole("button", { name: "1 bölme" }),
  "duzen-2": () => screen.getByRole("button", { name: "2 bölme" }),
  "duzen-4": () => screen.getByRole("button", { name: "4 bölme" }),
  "duzen-6": () => screen.getByRole("button", { name: "6 bölme" }),
  "bolme-kapat": () => ogesi("Bölme menüsü", /^Bölmeyi kapat/),
  "bolme-tek-basina": () => ogesi("Bölme menüsü", "Tek başına aç"),
  "bolme-degistir": () => ogesi("Bölme menüsü", "Başka oturumla değiştir"),
  degisiklikler: () => ogesi(BASLIK, "Değişiklikler"),
  "kontrol-noktalari": () => ogesi(BASLIK, "Kontrol noktaları"),
  onizleme: () => ogesi(BASLIK, "Önizleme"),
  terminal: () => screen.getByRole("button", { name: "Terminal" }),
  "oturum-agaci": () => ogesi(BASLIK, "Oturum ağacı"),
  catalla: () => screen.getByRole("button", { name: "Buradan çatalla" }),
  devret: () => screen.getByRole("button", { name: "Devret" }),
  "once-plan": () => ogesi(BASLIK, "Önce plan iste"),
  "once-plan-kapat": () => ogesi(BASLIK, "Plan istemeyi bırak"),
  "tasi-claude": () => ogesi(IKINCI, "Sohbeti Claude'a taşı"),
  "tasi-codex": () => ogesi(BASLIK, "Sohbeti Codex'e taşı"),
  "tasi-gemini": () => ogesi(BASLIK, "Sohbeti Gemini'ye taşı"),
  "listeden-kaldir": () => ogesi(BASLIK, "Listeden kaldır"),
  "ayar-ajanlar": () => ayarSayfasi("Ajanlar"),
  "ayar-kurallar": () => ayarSayfasi("Kurallar"),
  "ayar-hesaplar": () => ayarSayfasi("Hesaplar ve modeller"),
  "ayar-komutlar": () => ayarSayfasi("Komutlar ve beceriler"),
  "ayar-mcp": () => ayarSayfasi("MCP sunucuları"),
  "ayar-eklentiler": () => ayarSayfasi("Eklentiler"),
  "ayar-ada": () => ayarSayfasi("Ada penceresi"),
  "ayar-vault": () => ayarSayfasi("Vault"),
  "ayar-hafiza": () => ayarSayfasi("Hafıza"),
  "ayar-gorunum": () => ayarSayfasi("Görünüm"),
  "ayar-guvenlik": () => ayarSayfasi("Güvenlik ve izinler"),
  "ayar-tetikleyiciler": () => ayarSayfasi("Tetikleyiciler"),
  "ayar-yedek": () => ayarSayfasi("Yedek ve anlık görüntü"),
  "ayar-kisayollar": () => ayarSayfasi("Kısayollar"),
  "ayar-hakkinda": () => ayarSayfasi("Hakkında"),
};

async function ogesi(menu: string, ad: string | RegExp): Promise<HTMLElement> {
  // The title of a session also stands in the sidebar; its menu is the one that opens.
  await userEvent.click(screen.getByRole("button", { name: menu, expanded: false }));
  return screen.getByRole("menuitem", { name: ad });
}

function ayarSayfasi(ad: string): HTMLElement {
  const menu = within(screen.getByRole("complementary", { name: "Ayarlar" }));
  return menu.getByRole("button", { name: ad });
}

/** Brings the window to where the command can run. */
async function hazirla(
  kimlik: KomutKimligi,
  kisayollar: KisayolKaydi = {},
): Promise<SahteCekirdek> {
  cleanup();
  localStorage.clear();
  kisayollariKaydet(kisayollar);
  const cekirdek = await uygulamayiAc();
  if (kimlik === "klasor-sec" || kimlik === "projesiz-oturum") {
    return cekirdek;
  }
  await oturumuAc(kimlik === "tasi-claude" ? IKINCI : BASLIK);
  await durul();
  if (kimlik === "once-plan-kapat") {
    cekirdek.yayinla("s-1", { type: "plan_gate_changed", on: true });
  }
  if (kimlik === "catalla") {
    cekirdek.yayinla(
      "s-1",
      { type: "assistant_text", text: "Düzelttim." },
      { type: "turn_finished", is_error: false, context: null },
    );
  }
  if (kimlik.startsWith("bolme") || kimlik === "duzen-1") {
    // The new, empty pane has the focus.
    await userEvent.click(screen.getByRole("button", { name: "2 bölme" }));
  }
  if (kimlik.startsWith("bolme-")) {
    await userEvent.keyboard("{Control>}1{/Control}");
  }
  if (kimlik.startsWith("ayar-") || kimlik === "sohbete-don") {
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await durul();
  }
  return cekirdek;
}

const gorunen = () => document.body.textContent;

async function paletteCalistir(kimlik: PaletKomutu): Promise<void> {
  await paletiAc();
  const bulunan = satir(ADLAR[kimlik]);
  expect(bulunan.getAttribute("aria-disabled"), `${kimlik} can run`).toBeNull();
  await userEvent.click(bulunan);
  expect(palet()).toBeNull();
}

/** The names, written out by hand, as the palette shows them. */
const ADLAR: Record<PaletKomutu, string> = {
  "yeni-oturum": "Yeni oturum",
  ara: "Ara",
  ayarlar: "Ayarlar",
  "klasor-sec": "Klasör seç",
  "projesiz-oturum": "Projesiz oturum",
  "claude-oturumlari": "Claude Code oturumlarını listele",
  "kontrol-odasi": "Kontrol odası",
  "sohbete-don": "Sohbete dön",
  vault: "Vault",
  "duzen-1": "1 bölme",
  "duzen-2": "2 bölme",
  "duzen-4": "4 bölme",
  "duzen-6": "6 bölme",
  "bolme-kapat": "Bölmeyi kapat",
  "bolme-tek-basina": "Tek başına aç",
  "bolme-degistir": "Başka oturumla değiştir",
  degisiklikler: "Değişiklikler",
  "kontrol-noktalari": "Kontrol noktaları",
  onizleme: "Önizleme",
  terminal: "Terminal",
  "oturum-agaci": "Oturum ağacı",
  catalla: "Buradan çatalla",
  devret: "Devret",
  "once-plan": "Önce plan iste",
  "once-plan-kapat": "Plan istemeyi bırak",
  "tasi-claude": "Sohbeti Claude'a taşı",
  "tasi-codex": "Sohbeti Codex'e taşı",
  "tasi-gemini": "Sohbeti Gemini'ye taşı",
  "listeden-kaldir": "Listeden kaldır",
  "ayar-ajanlar": "Ajanlar",
  "ayar-kurallar": "Kurallar",
  "ayar-hesaplar": "Hesaplar ve modeller",
  "ayar-komutlar": "Komutlar ve beceriler",
  "ayar-mcp": "MCP sunucuları",
  "ayar-eklentiler": "Eklentiler",
  "ayar-ada": "Ada penceresi",
  "ayar-vault": "Vault ayarlarını aç",
  "ayar-hafiza": "Hafıza",
  "ayar-gorunum": "Görünüm",
  "ayar-guvenlik": "Güvenlik ve izinler",
  "ayar-tetikleyiciler": "Tetikleyiciler",
  "ayar-yedek": "Yedek ve anlık görüntü",
  "ayar-kisayollar": "Kısayollar",
  "ayar-hakkinda": "Hakkında",
};

describe("every command of the palette", () => {
  it.each(PALET_KOMUTLARI)(
    "%s is a button or a menu entry too, and does the same",
    async (kimlik) => {
      await hazirla(kimlik);
      const once = gorunen();
      const yer = YERLER[kimlik];
      expect(yer, `${kimlik} needs a place in the menus`).toBeTypeOf("function");
      await userEvent.click(await yer());
      await durul();
      const menuden = gorunen();
      expect(menuden).not.toBe(once);

      await hazirla(kimlik);
      await paletteCalistir(kimlik);
      await durul();

      expect(gorunen()).toBe(menuden);
    },
  );
});

it("has no two lines with the same name", async () => {
  await uygulamayiAc();
  await durul();
  await paletiAc();
  expect(satirlar().filter((ad, sira, hepsi) => hepsi.indexOf(ad) !== sira)).toEqual([]);
});

describe("approvals", () => {
  /** What the core was asked to do beyond reading. */
  const degistirenler = (cekirdek: SahteCekirdek, once: number) =>
    cekirdek.istekler
      .slice(once)
      .filter((istek) => istekSinifi(istek) !== "okur")
      .map(({ method }) => method);

  // Every command gets keys of its own, so that those without a default are tried too.
  const tuslari = (kimlik: KomutKimligi): Kisayol => ({
    ctrl: true,
    alt: false,
    shift: true,
    tus: kimlik === "bolmeye-gec" ? RAKAM : "j",
  });

  it.each(KOMUT_KIMLIKLERI)("are not given by %s while cards wait", async (kimlik) => {
    const cekirdek = await hazirla(kimlik, { [kimlik]: tuslari(kimlik) });
    // No plan waits where none is asked for.
    const kartlar = BEKLEYEN_KARTLAR.filter(
      ({ type }) => kimlik !== "once-plan" || type !== "plan_proposed",
    );
    cekirdek.yayinla(kimlik === "tasi-claude" ? "s-2" : "s-1", ...kartlar);
    await durul();
    const once = cekirdek.istekler.length;
    const onceki = document.body.innerHTML;

    fireEvent.keyDown(document.body, {
      key: kimlik === "bolmeye-gec" ? "1" : "J",
      ctrlKey: true,
      shiftKey: true,
    });
    await durul();

    expect(document.body.innerHTML, "the command ran").not.toBe(onceki);
    const izinli: readonly string[] = komutTanimi(kimlik).degistirir ?? [];
    expect(degistirenler(cekirdek, once).filter((istek) => !izinli.includes(istek))).toEqual([]);
  });

  it("have a class for every request, and those that answer a card are approvals", () => {
    expect(ISTEK_SINIFI.answer_permission).toBe("onay");
    expect(ISTEK_SINIFI.answer_secret).toBe("onay");
    expect(ISTEK_SINIFI.answer_question).toBe("onay");
    expect(ISTEK_SINIFI.answer_plan).toBe("onay");
    expect(ISTEK_SINIFI.use_plan).toBe("onay");
    // No agent waits for it, but only the card of the draft shows what it would save.
    expect(ISTEK_SINIFI.answer_settings_draft).toBe("yerinde");
    expect(ISTEK_SINIFI.set_permission_settings).toBe("onay");
    // Reading the list of servers is no approval; opening or running one is.
    expect(istekSinifi({ method: "mcp", params: { request: { kind: "list" } } })).toBe("okur");
    for (const kind of ["switch_on", "try"] as const) {
      const request = { kind, id: "s", fingerprint: "f" };
      expect(istekSinifi({ method: "mcp", params: { request } })).toBe("onay");
    }
    // The same for the plugins: one comes in and runs only from its own page.
    expect(istekSinifi({ method: "plugins", params: { request: { kind: "list" } } })).toBe("okur");
    const kurma = { kind: "install", folder: "C:/eklenti", fingerprint: "f" } as const;
    expect(istekSinifi({ method: "plugins", params: { request: kurma } })).toBe("onay");
    // Looking at the memory is no approval; saving a proposal or opening it to agents is.
    expect(ISTEK_SINIFI.memory).toBe("onay");
    expect(ISTEK_SINIFI.use_memory).toBe("onay");
    const { list, answer, restore, set_settings } = HAFIZA_ISTEK_SINIFI;
    expect(list).toBe("okur");
    expect([answer, restore, set_settings]).toEqual(["onay", "onay", "onay"]);
    expect(
      istekSinifi({
        method: "memory",
        params: { request: { ask: "answer", id: "m", fingerprint: "f", keep: true } },
      }),
    ).toBe("onay");
    // The board is only read by its list and its panel; a command may start no agent from it.
    expect(
      istekSinifi({ method: "board", params: { request: { kind: "cards", folder: "C:/kod" } } }),
    ).toBe("okur");
    const baslat = {
      kind: "start",
      id: "k",
      agent: "codex",
      definition_id: null,
      branch: "phoenix/k",
    } as const;
    expect(istekSinifi({ method: "board", params: { request: baslat } })).toBe("yerinde");
    expect(ISTEK_SINIFI.board).toBe("yerinde");
    // Nor is looking at the merge queue; running its command or writing the target is.
    const kuyruk = (request: MergeRequest) => istekSinifi({ method: "merge", params: { request } });
    expect(kuyruk({ kind: "look", folder: "C:/kod" })).toBe("okur");
    expect(kuyruk({ kind: "start", folder: "C:/kod", command: "npm test" })).toBe("onay");
    expect(kuyruk({ kind: "approve", folder: "C:/kod", fingerprint: "f" })).toBe("onay");
    for (const kimlik of KOMUT_KIMLIKLERI) {
      for (const istek of komutTanimi(kimlik).degistirir ?? []) {
        expect(ISTEK_SINIFI[istek]).toBe("degistirir");
      }
    }
  });

  it("cannot be registered as a command", () => {
    const tanim = { grup: "oturum", simge: "check", yer: "kenar" } as const;
    // Each of these lines is an error for the type checker; `npm run typecheck` fails if one stops being so.
    // @ts-expect-error an approval has no place among the commands
    komutlariKaydet({ "izin-ver": tanim });
    // @ts-expect-error an approval has no place among the commands
    komutlariKaydet({ "hepsini-onayla": tanim });
    // @ts-expect-error a command cannot say that it answers a permission card
    komutlariKaydet({ baska: { ...tanim, degistirir: ["answer_permission"] } });
    // @ts-expect-error a command cannot say that it answers the card of a plan
    komutlariKaydet({ baska: { ...tanim, degistirir: ["answer_plan"] } });
    // @ts-expect-error a command cannot say that it saves a draft of settings
    komutlariKaydet({ baska: { ...tanim, degistirir: ["answer_settings_draft"] } });
    // @ts-expect-error an approval has no place among the commands
    komutlariKaydet({ "plani-onayla": tanim });
    // @ts-expect-error a command cannot say that it loosens the permission settings
    komutlariKaydet({ baska: { ...tanim, degistirir: ["set_permission_settings"] } });

    expect(ONAY_EYLEMLERI.filter((ad) => ad in KOMUTLAR)).toEqual([]);
  });
});
