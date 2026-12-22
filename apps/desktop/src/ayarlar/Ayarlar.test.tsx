import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { version } from "../../package.json";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { ThemeChoice } from "../tema/tema";
import { Ayarlar, type AyarlarCekirdegi, type AyarlarKabuk } from "./Ayarlar";

/** The core's answers about permissions, checked the way the core checks them. */
class SahteCekirdek implements AyarlarCekirdegi {
  readonly istekler: Request[] = [];
  ayar: PermissionConfig = { shell_mode: "ask_always", file_mode: "free_in_project", rules: [] };
  /** The next save fails with this, as a refused or lost request does. */
  kayitHatasi: Error | null = null;

  istek = vi.fn(async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "get_permission_settings":
        return { type: "permission_settings", settings: structuredClone(this.ayar) };
      case "set_permission_settings": {
        if (this.kayitHatasi) {
          throw this.kayitHatasi;
        }
        const tumuneIzin = istek.params.settings.rules.some(
          (kural) => kural.pattern.trim() === "*" && kural.decision === "allow",
        );
        if (tumuneIzin) {
          throw new IstekHatasi({
            code: "invalid_request",
            message: "a rule that allows every command cannot be saved",
            agent_state: null,
          });
        }
        this.ayar = structuredClone(istek.params.settings);
        return { type: "accepted" };
      }
      default:
        throw new Error(`unexpected request ${istek.method}`);
    }
  });

  kayitlar(): PermissionConfig[] {
    return this.istekler.flatMap((istek) =>
      istek.method === "set_permission_settings" ? [istek.params.settings] : [],
    );
  }
}

/** The desktop shell's start-with-the-computer setting, without touching the real system. */
class SahteKabuk implements AyarlarKabuk {
  acik = false;
  /** Reading the setting fails with this, as the shell's rejected command does. */
  okumaHatasi: string | null = null;
  /** The next change fails with this. */
  ayarHatasi: string | null = null;
  readonly ayarlar: boolean[] = [];

  acilistaBaslat = vi.fn(async (): Promise<boolean> => {
    if (this.okumaHatasi) {
      throw this.okumaHatasi;
    }
    return this.acik;
  });

  acilistaBaslatAyarla = vi.fn(async (acik: boolean): Promise<void> => {
    this.ayarlar.push(acik);
    if (this.ayarHatasi) {
      throw this.ayarHatasi;
    }
    this.acik = acik;
  });
}

let cekirdek: SahteCekirdek;
let kabuk: SahteKabuk;
let tema: ThemeChoice;
const onTema = vi.fn((secim: ThemeChoice) => {
  tema = secim;
});
const onYenidenTara = vi.fn();
const onKapat = vi.fn();

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  kabuk = new SahteKabuk();
  tema = "phoenix";
  onTema.mockClear();
  onYenidenTara.mockClear();
  onKapat.mockClear();
});

function claude(state: AgentState): AgentReport {
  return { agent: "claude", state, version: null };
}

function ac(ajanRaporlari: AgentReport[] | null = [claude({ status: "ready" })]) {
  return render(
    <Ayarlar
      cekirdek={cekirdek}
      kabuk={kabuk}
      ajanRaporlari={ajanRaporlari}
      onYenidenTara={onYenidenTara}
      tema={tema}
      onTema={onTema}
      onKapat={onKapat}
    />,
  );
}

const gezinme = () => within(screen.getByRole("navigation"));

async function sayfayaGit(ad: string): Promise<void> {
  await userEvent.click(gezinme().getByRole("button", { name: ad }));
}

function secenek(grup: string, ad: string): HTMLElement {
  return within(screen.getByRole("group", { name: grup })).getByRole("button", { name: ad });
}

const secili = (oge: HTMLElement) => oge.getAttribute("aria-pressed");

async function guvenligiAc(): Promise<void> {
  await sayfayaGit("Güvenlik ve izinler");
  await waitFor(() => expect(secili(secenek("Kabuk komutları", "Her seferinde sor"))).toBe("true"));
}

async function kurallariAc(): Promise<void> {
  await guvenligiAc();
  await userEvent.click(screen.getByRole("button", { name: /Komut kuralları/ }));
  await screen.findByRole("heading", { name: "Komut kuralları" });
}

describe("Ayarlar: what is shown in the live app", () => {
  it("lists only the pages that have something working", () => {
    ac();

    const adlar = gezinme()
      .getAllByRole("button")
      .map((dugme) => dugme.textContent);
    expect(adlar).toEqual([
      "Genel",
      "Hesaplar ve modeller",
      "Görünüm",
      "Güvenlik ve izinler",
      "Hakkında",
    ]);
    expect(screen.queryByText("Ayarlarda ara")).toBeNull();
    expect(screen.queryByPlaceholderText("Ayarlarda ara")).toBeNull();
  });

  it("leaves out every control the core does not support yet", async () => {
    ac();
    const desteklenmeyen = [
      "Yönet",
      "Yerel modeller",
      "Kullanım sınırları",
      "Yazı boyutu",
      "Yoğunluk",
      "Hareket",
      "Ağ erişimi",
      "Telefondan başlayan işler sıkı modda çalışsın",
      "Sırları maskele",
      "Uzaktan erişim",
      "Güncellemeleri denetle",
      "Kaynak kodu",
      "Phoenix hiçbir veriyi dışarı göndermez.",
      "Kuralı dene",
      "Dil",
      "Pencere kapanınca ajanlar çalışmaya devam etsin",
      "Güncellemeler",
      "Oturumlar",
      "Varsayılan izin modu",
      "Oturum geçmişi",
      "Kullanım verisi gönder",
      "Çökme raporu gönder",
    ];
    const bak = () => {
      for (const metin of desteklenmeyen) {
        expect(screen.queryByText(metin), metin).toBeNull();
      }
    };

    bak();
    await sayfayaGit("Hesaplar ve modeller");
    bak();
    await sayfayaGit("Görünüm");
    bak();
    await guvenligiAc();
    bak();
    await userEvent.click(screen.getByRole("button", { name: /Komut kuralları/ }));
    bak();
    await sayfayaGit("Hakkında");
    bak();
  });

  it("goes back to the chat from the settings' own button", async () => {
    ac();

    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    expect(onKapat).toHaveBeenCalledTimes(1);
  });
});

describe("Ayarlar: general", () => {
  const anahtar = () => screen.getByRole("switch", { name: "Bilgisayar açılınca başlat" });

  it("opens on the general page with only the start-with-the-computer switch", async () => {
    ac();

    expect(screen.getByRole("heading", { name: "Genel" })).toBeTruthy();
    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("false"));
    expect(screen.getAllByRole("switch")).toHaveLength(1);
    expect(kabuk.acilistaBaslatAyarla).not.toHaveBeenCalled();
  });

  it("shows the shell's real setting", async () => {
    kabuk.acik = true;
    ac();

    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("true"));
  });

  it("changes the setting through the shell and shows what the shell then holds", async () => {
    ac();
    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("false"));

    await userEvent.click(anahtar());

    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("true"));
    expect(kabuk.ayarlar).toEqual([true]);

    await userEvent.click(anahtar());

    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("false"));
    expect(kabuk.ayarlar).toEqual([true, false]);
  });

  it("keeps the old value and shows the shell's reason when the change fails", async () => {
    kabuk.ayarHatasi = "Açılışta başlatma ayarı değiştirilemedi: erişim reddedildi";
    ac();
    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("false"));

    await userEvent.click(anahtar());

    const uyari = await screen.findByRole("alert");
    expect(within(uyari).getByText("Kaydedilemedi")).toBeTruthy();
    expect(
      within(uyari).getByText("Açılışta başlatma ayarı değiştirilemedi: erişim reddedildi"),
    ).toBeTruthy();
    expect(anahtar().getAttribute("aria-checked")).toBe("false");
    expect(kabuk.acik).toBe(false);
  });

  it("shows the shell's reason and no switch when the setting cannot be read", async () => {
    kabuk.okumaHatasi = "Açılışta başlatma ayarı okunamadı: erişim reddedildi";
    ac();

    const uyari = await screen.findByRole("alert");
    expect(within(uyari).getByText("Ayarlar okunamadı")).toBeTruthy();
    expect(
      within(uyari).getByText("Açılışta başlatma ayarı okunamadı: erişim reddedildi"),
    ).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });
});

describe("Ayarlar: accounts and models", () => {
  it("shows whether Claude Code is installed and signed in", async () => {
    ac([claude({ status: "login_required" })]);
    await sayfayaGit("Hesaplar ve modeller");

    const grup = within(screen.getByRole("region", { name: "Bağlı ajanlar" }));
    expect(grup.getByText("Claude Code")).toBeTruthy();
    expect(grup.getByText("Giriş gerekli")).toBeTruthy();
  });

  it("shows the version the core found", async () => {
    ac([claude({ status: "version_unsupported", installed: "1.0.3", minimum: "2.0.0" })]);
    await sayfayaGit("Hesaplar ve modeller");

    expect(screen.getByText("1.0.3 · bulundu")).toBeTruthy();
    expect(screen.getByText("Desteklenmiyor")).toBeTruthy();
  });

  it("lists Codex CLI beside Claude Code with the version it reported", async () => {
    ac([
      claude({ status: "ready" }),
      { agent: "codex", state: { status: "ready" }, version: "0.179.0" },
    ]);
    await sayfayaGit("Hesaplar ve modeller");

    const grup = within(screen.getByRole("region", { name: "Bağlı ajanlar" }));
    const codex = within(grup.getByText("Codex CLI").closest(".acc") as HTMLElement);
    expect(codex.getByText("0.179.0 · bulundu")).toBeTruthy();
    expect(codex.getByText("Giriş yapıldı")).toBeTruthy();
  });

  it("asks the core again when the user rescans", async () => {
    ac();
    await sayfayaGit("Hesaplar ve modeller");

    await userEvent.click(screen.getByRole("button", { name: "Yeniden tara" }));

    expect(onYenidenTara).toHaveBeenCalledTimes(1);
  });
});

describe("Ayarlar: appearance and about", () => {
  it("applies the theme the user picks", async () => {
    const { rerender } = ac();
    await sayfayaGit("Görünüm");

    expect(secili(screen.getByRole("button", { name: "Phoenix" }))).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Koyu" }));

    expect(onTema).toHaveBeenCalledWith("koyu");
    rerender(
      <Ayarlar
        cekirdek={cekirdek}
        kabuk={kabuk}
        ajanRaporlari={null}
        onYenidenTara={onYenidenTara}
        tema={tema}
        onTema={onTema}
        onKapat={onKapat}
      />,
    );
    expect(secili(screen.getByRole("button", { name: "Koyu" }))).toBe("true");
    expect(secili(screen.getByRole("button", { name: "Phoenix" }))).toBe("false");
  });

  it("shows the app's own version", async () => {
    ac();

    await sayfayaGit("Hakkında");

    expect(screen.getByText(`Phoenix ${version}`)).toBeTruthy();
  });
});

describe("Ayarlar: security and permissions", () => {
  it("reads the settings from the core and sends nothing until the user changes one", async () => {
    cekirdek.ayar = { shell_mode: "never_ask", file_mode: "ask_always", rules: [] };
    ac();

    await sayfayaGit("Güvenlik ve izinler");

    await waitFor(() => expect(secili(secenek("Kabuk komutları", "Sorma"))).toBe("true"));
    expect(secili(secenek("Dosya yazma", "Her seferinde sor"))).toBe("true");
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("saves a mode as soon as it is picked and shows what the core then holds", async () => {
    ac();
    await guvenligiAc();

    await userEvent.click(secenek("Kabuk komutları", "Güvenli listeyi geç"));

    await waitFor(() =>
      expect(secili(secenek("Kabuk komutları", "Güvenli listeyi geç"))).toBe("true"),
    );
    expect(cekirdek.kayitlar()).toEqual([
      { shell_mode: "skip_safe_list", file_mode: "free_in_project", rules: [] },
    ]);
    expect(cekirdek.ayar.shell_mode).toBe("skip_safe_list");
  });

  it("does not show a mode as saved when the core refuses it", async () => {
    ac();
    await guvenligiAc();
    cekirdek.kayitHatasi = new IstekHatasi({
      code: "internal",
      message: "the event store failed",
      agent_state: null,
    });

    await userEvent.click(secenek("Kabuk komutları", "Sorma"));

    const uyari = await screen.findByRole("alert");
    expect(within(uyari).getByText("Kaydedilemedi")).toBeTruthy();
    expect(within(uyari).getByText("the event store failed")).toBeTruthy();
    expect(secili(secenek("Kabuk komutları", "Sorma"))).toBe("false");
    expect(secili(secenek("Kabuk komutları", "Her seferinde sor"))).toBe("true");
  });

  const isaretliSatirlar = () =>
    screen
      .queryAllByRole("img", { name: "Gevşetildi" })
      .map((isaret) => isaret.closest(".srow2")?.querySelector("b")?.textContent);

  it("marks nothing in a new installation", async () => {
    ac();
    await guvenligiAc();

    expect(isaretliSatirlar()).toEqual([]);
  });

  it("marks nothing when both modes ask every time", async () => {
    cekirdek.ayar = { shell_mode: "ask_always", file_mode: "ask_always", rules: [] };
    ac();
    await guvenligiAc();

    expect(isaretliSatirlar()).toEqual([]);
  });

  it("marks the shell mode the user loosens, not the file mode the core starts with", async () => {
    cekirdek.ayar = { shell_mode: "ask_always", file_mode: "ask_always", rules: [] };
    ac();
    await guvenligiAc();

    await userEvent.click(secenek("Kabuk komutları", "Sorma"));
    await waitFor(() => expect(isaretliSatirlar()).toEqual(["Kabuk komutları"]));

    await userEvent.click(secenek("Dosya yazma", "Proje içinde serbest"));
    await waitFor(() => expect(cekirdek.ayar.file_mode).toBe("free_in_project"));
    expect(isaretliSatirlar()).toEqual(["Kabuk komutları"]);
  });
});

describe("Ayarlar: command rules", () => {
  const tablo = () => within(screen.getByRole("table"));

  it("lists the core's rules with their decisions", async () => {
    cekirdek.ayar.rules = [
      { pattern: "pytest *", decision: "allow" },
      { pattern: "git push *", decision: "ask" },
      { pattern: "git reset --hard *", decision: "deny" },
    ];
    ac();
    await kurallariAc();

    const satirlar = tablo().getAllByRole("row").slice(1);
    expect(satirlar.map((satir) => satir.textContent)).toEqual([
      expect.stringContaining("pytest *İzin ver"),
      expect.stringContaining("git push *Sor"),
      expect.stringContaining("git reset --hard *Yasakla"),
    ]);
  });

  it("adds a rule only when the user saves it", async () => {
    ac();
    await kurallariAc();

    await userEvent.click(screen.getByRole("button", { name: "Kural ekle" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Kalıp" }), "npm run *");
    await userEvent.click(secenek("Karar", "Yasakla"));
    expect(cekirdek.kayitlar()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    await waitFor(() => expect(tablo().getByText("npm run *")).toBeTruthy());
    expect(cekirdek.kayitlar()).toEqual([
      {
        shell_mode: "ask_always",
        file_mode: "free_in_project",
        rules: [{ pattern: "npm run *", decision: "deny" }],
      },
    ]);
    expect(screen.queryByRole("textbox", { name: "Kalıp" })).toBeNull();
  });

  it("shows why the core refuses a rule that allows everything, and keeps it out of the list", async () => {
    ac();
    await kurallariAc();

    await userEvent.click(screen.getByRole("button", { name: "Kural ekle" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Kalıp" }), "*");
    await userEvent.click(secenek("Karar", "İzin ver"));
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));

    const uyari = await screen.findByRole("alert");
    expect(
      within(uyari).getByText("a rule that allows every command cannot be saved"),
    ).toBeTruthy();
    expect(tablo().getAllByRole("row")).toHaveLength(1);
    expect(cekirdek.ayar.rules).toEqual([]);
    expect((screen.getByRole("textbox", { name: "Kalıp" }) as HTMLInputElement).value).toBe("*");
  });

  it("drops an unsaved rule when the user cancels", async () => {
    ac();
    await kurallariAc();

    await userEvent.click(screen.getByRole("button", { name: "Kural ekle" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Kalıp" }), "cargo test *");
    await userEvent.click(screen.getByRole("button", { name: "İptal" }));

    expect(screen.queryByRole("textbox", { name: "Kalıp" })).toBeNull();
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("changes a rule's decision and removes a rule from its menu", async () => {
    cekirdek.ayar.rules = [
      { pattern: "pytest *", decision: "allow" },
      { pattern: "git push *", decision: "ask" },
    ];
    ac();
    await kurallariAc();

    await userEvent.click(screen.getByRole("button", { name: "git push * için seçenekler" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Yasakla" }));
    await waitFor(() => expect(cekirdek.ayar.rules[1]?.decision).toBe("deny"));

    await userEvent.click(screen.getByRole("button", { name: "pytest * için seçenekler" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kaldır" }));

    await waitFor(() => expect(tablo().queryByText("pytest *")).toBeNull());
    expect(cekirdek.ayar.rules).toEqual([{ pattern: "git push *", decision: "deny" }]);
  });

  it("goes back to the security page from the menu", async () => {
    ac();
    await kurallariAc();

    await sayfayaGit("Güvenlik ve izinler");

    expect(screen.getByRole("group", { name: "Kabuk komutları" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Komut kuralları" })).toBeNull();
  });
});
