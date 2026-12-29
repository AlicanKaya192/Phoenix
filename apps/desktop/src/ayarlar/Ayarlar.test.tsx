import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { version } from "../../package.json";
import { ORNEK_TARAYICI } from "../ajanTarayicisi/ornekTarayici";
import { ORNEK_KASA } from "../girisKasasi/ornekKasa";
import { ORNEK_KAPSAYICI } from "../kapsayici/ornekKapsayici";
import type { Kota } from "../kullanim/kota";
import type { AjanTuru } from "../ortak/ajanlar";
import { POLITIKA_YOK } from "../politika/ornekPolitika";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentLimits } from "../protokol/uretilen/AgentLimits";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { ThemeChoice } from "../tema/tema";
import { Ayarlar, type AyarlarCekirdegi, type AyarlarKabuk, type CanliSayfa } from "./Ayarlar";

/** What a new installation holds. */
const YENI_KURULUM: PermissionConfig = {
  shell_mode: "ask_always",
  file_mode: "free_in_project",
  rules: [],
  codex: { approval: "every_action", write_scope: "project_folder" },
  codex_warning_hidden: false,
  saved_rules_on: false,
  secret_files_unasked: false,
  spoken_harm_unasked: false,
  spoken_search_unasked: false,
  opened: [],
  computer: "off",
};

/** The core's answers about permissions, checked the way the core checks them. */
class SahteCekirdek implements AyarlarCekirdegi {
  readonly istekler: Request[] = [];
  ayar: PermissionConfig = { ...YENI_KURULUM };
  sinirlar: AgentLimits = { max_running_turns: 4 };
  private uyarildi = false;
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
      case "logins":
        return {
          type: "logins",
          reply: { kind: "listing", listing: { ...ORNEK_KASA, on: false } },
        };
      case "browser":
        return {
          type: "browser",
          reply: { kind: "listing", listing: { ...ORNEK_TARAYICI, on: false } },
        };
      case "watcher":
        return {
          type: "watcher",
          reply: { kind: "state", state: { on: false, model: null } },
        };
      case "finish_notice":
        return {
          type: "finish_notice",
          reply: { kind: "state", state: { on: false, host: null, last: null } },
        };
      case "bridge":
        return {
          type: "bridge",
          reply: {
            kind: "state",
            state: {
              on: false,
              bot: null,
              agent: "claude",
              folder: null,
              keeps_permissions: false,
              people: [],
              invitation: null,
              trouble: null,
            },
          },
        };
      case "container":
        return { type: "container", reply: { kind: "state", state: ORNEK_KAPSAYICI } };
      case "local_api":
        return {
          type: "local_api",
          reply: { kind: "state", state: { on: false, address: null, keys: [] } },
        };
      case "list_saved_rules":
        return { type: "saved_rules", rules: [] };
      case "get_workspace_settings":
        return {
          type: "workspace_settings",
          settings: {
            worktree_per_session: false,
            moving_chats_on: false,
            skill_suggestions_on: false,
          },
        };
      case "get_policy":
        return { type: "policy", policy: POLITIKA_YOK };
      case "get_routing":
        return {
          type: "routing",
          settings: {
            on: false,
            rules: [],
            fallback: { tier: "medium", agent: "claude", model: null },
            whole_words: false,
            goes_up_unasked: false,
          },
        };
      case "get_agent_limits":
        return { type: "agent_limits", limits: { ...this.sinirlar }, paused: false };
      case "set_agent_limits": {
        if (this.kayitHatasi) {
          throw this.kayitHatasi;
        }
        this.sinirlar = { ...istek.params.limits };
        const uyar = this.sinirlar.max_running_turns > 8 && !this.uyarildi;
        this.uyarildi ||= uyar;
        return { type: "agent_limits_saved", warn_about_usage: uyar };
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
let kotalar: Map<AjanTuru, Kota>;
let simdi: Date;
const onYenidenTara = vi.fn();
const onGiris = vi.fn();
const onSayfaAc = vi.fn();
const onKapat = vi.fn();

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  kabuk = new SahteKabuk();
  tema = "phoenix";
  kotalar = new Map();
  simdi = new Date();
  onTema.mockClear();
  onGiris.mockClear();
  onSayfaAc.mockClear();
  onYenidenTara.mockClear();
  onKapat.mockClear();
});

function claude(state: AgentState): AgentReport {
  return { agent: "claude", state, version: null };
}

function ac(
  ajanRaporlari: AgentReport[] | null = [claude({ status: "ready" })],
  ilkSayfa?: CanliSayfa,
) {
  return render(
    <Ayarlar
      cekirdek={cekirdek}
      kabuk={kabuk}
      ajanRaporlari={ajanRaporlari}
      kotalar={kotalar}
      onYenidenTara={onYenidenTara}
      onGiris={onGiris}
      onSayfaAc={onSayfaAc}
      ilkSayfa={ilkSayfa}
      simdi={() => simdi}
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
      "Ajanlar",
      "Kurallar",
      "Komutlar ve beceriler",
      "Hesaplar ve modeller",
      "MCP sunucuları",
      "Eklentiler",
      "Telefon ve eşleşme",
      "Vault",
      "Hafıza",
      "Görünüm",
      "Güvenlik ve izinler",
      "Tetikleyiciler",
      "Yedek ve anlık görüntü",
      "Kısayollar",
      "Hakkında",
    ]);
  });

  it("leaves out every control the core does not support yet", async () => {
    ac();
    const desteklenmeyen = [
      "Yönet",
      "Yerel modeller",
      "Devir zinciri için en çok adım",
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
      "Dil",
      "Pencere kapanınca ajanlar çalışmaya devam etsin",
      "Güncellemeler",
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
    // Only the routing rules on the accounts page can be tried.
    expect(screen.queryByText("Kuralı dene")).toBeNull();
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

  it("opens on the general page with only the switches that work", async () => {
    ac();

    expect(screen.getByRole("heading", { name: "Genel" })).toBeTruthy();
    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("false"));
    // Starting with the computer, worktrees and moving chats; all off. The agent's page comes up.
    expect(screen.getAllByRole("switch").map((acma) => acma.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "false",
      "true",
    ]);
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
  const SIMDI = new Date(2026, 11, 22, 14, 54);
  const codex = (state: AgentState, version: string | null = null): AgentReport => ({
    agent: "codex",
    state,
    version,
  });
  const pencere = (utilization: number | null, dk: number, yenilenme: Date): QuotaWindow => ({
    name: `pencere-${dk}`,
    utilization,
    resets_at_ms: yenilenme.getTime(),
    duration_mins: dk,
  });
  const grup = () => within(screen.getByRole("region", { name: "Bağlı ajanlar ve kullanım" }));
  const satir = (ad: string) => within(grup().getByRole("group", { name: ad }));
  const sinirGrubu = () => screen.findByRole("group", { name: "Aynı anda en çok çalışan ajan" });
  /** What is announced on the page; the routing rules keep empty places for it. */
  const duyuru = () => screen.queryAllByRole("status").find((yer) => yer.textContent) ?? null;
  const duyuruyuBekle = () =>
    waitFor(() => {
      const yer = duyuru();
      if (!yer) {
        throw new Error("nothing is announced");
      }
      return yer;
    });
  const hesaplariAc = async (...raporlar: AgentReport[]) => {
    ac(raporlar);
    await sayfayaGit("Hesaplar ve modeller");
  };

  it("shows both windows of an agent that reported its usage, and how old they are", async () => {
    kotalar.set("claude", {
      anMs: SIMDI.getTime(),
      pencereler: [
        pencere(86, 300, new Date(2026, 11, 22, 15, 40)),
        pencere(52, 10_080, new Date(2026, 11, 25, 9, 0)),
      ],
    });
    simdi = SIMDI;
    await hesaplariAc({ ...claude({ status: "ready" }), version: "2.1.332" });

    const metin = grup().getByRole("group", { name: "Claude Code" }).textContent;
    expect(metin).toContain("2.1.332 · Giriş yapıldı");
    expect(metin).toContain("5 saatlik pencere%86kullanıldı");
    expect(metin).toContain("15:40'ta yenilenir · 46 dk sonra");
    expect(metin).toContain("Haftalık pencere%52kullanıldı");
    expect(metin).toContain("az önce");
    expect(metin).not.toContain("tek pencere");
  });

  it("says so when the CLI reported a single window", async () => {
    kotalar.set("codex", {
      anMs: SIMDI.getTime() - 2 * 3_600_000,
      pencereler: [pencere(38, 10_080, new Date(2026, 11, 28, 10, 0))],
    });
    simdi = SIMDI;
    await hesaplariAc(codex({ status: "ready" }));

    const metin = grup().getByRole("group", { name: "Codex CLI" }).textContent;
    expect(metin).toContain("%38");
    expect(metin).toContain("CLI tek pencere bildirdi");
    expect(metin).toContain("2 sa önce");
  });

  it("does not show unknown usage as zero", async () => {
    await hesaplariAc(codex({ status: "ready" }, "0.179.0"));

    const hesap = satir("Codex CLI");
    expect(hesap.getByText("Henüz değer yok")).toBeTruthy();
    expect(hesap.getByText("bilinmiyor")).toBeTruthy();
    expect(hesap.getByText("bağlı")).toBeTruthy();
    expect(hesap.queryByText("%0")).toBeNull();
  });

  it.each([
    [{ status: "login_required" }, "Giriş gerekli", "Giriş için terminali aç"],
    [{ status: "cli_missing" }, "kurulu değil", "Kurulum sayfasını aç"],
    [
      { status: "version_unsupported", installed: "1.0.3", minimum: "2.0.0" },
      "1.0.3 · Desteklenmiyor",
      "Güncelleme adımları",
    ],
  ] satisfies [AgentState, string, string][])(
    "offers what an agent that cannot be used needs: %o",
    async (durum, alt, dugme) => {
      await hesaplariAc(codex(durum));

      const hesap = satir("Codex CLI");
      expect(hesap.getByText(alt)).toBeTruthy();
      expect(hesap.getByText("Bağlanınca kullanımı burada görünür.")).toBeTruthy();
      await userEvent.click(hesap.getByRole("button", { name: `Codex CLI: ${dugme}` }));

      if (durum.status === "login_required") {
        expect(onGiris).toHaveBeenCalledWith("codex");
      } else {
        expect(onSayfaAc).toHaveBeenCalledWith("https://developers.openai.com/codex/cli");
      }
    },
  );

  it("asks the core again when the user rescans", async () => {
    await hesaplariAc(claude({ status: "ready" }));

    await userEvent.click(screen.getByRole("button", { name: "Yeniden tara" }));

    expect(onYenidenTara).toHaveBeenCalledTimes(1);
  });

  it("changes how many agents work at once and shows what the core kept", async () => {
    await hesaplariAc(claude({ status: "ready" }));
    const sayac = within(await sinirGrubu());
    expect(sayac.getByText("4")).toBeTruthy();

    await userEvent.click(sayac.getByRole("button", { name: "Artır" }));
    expect(await sayac.findByText("5")).toBeTruthy();
    await userEvent.click(sayac.getByRole("button", { name: "Azalt" }));
    expect(await sayac.findByText("4")).toBeTruthy();

    expect(cekirdek.sinirlar.max_running_turns).toBe(4);
    expect(duyuru()).toBeNull();
  });

  it("does not go below one agent", async () => {
    cekirdek.sinirlar = { max_running_turns: 1 };
    await hesaplariAc(claude({ status: "ready" }));
    const sayac = within(await sinirGrubu());

    const azalt = sayac.getByRole("button", { name: "Azalt" });
    expect(azalt.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(azalt);

    expect(cekirdek.istekler.some((istek) => istek.method === "set_agent_limits")).toBe(false);
  });

  it("warns once when the limit goes past eight, until the user has read it", async () => {
    cekirdek.sinirlar = { max_running_turns: 8 };
    await hesaplariAc(claude({ status: "ready" }));
    const sayac = within(await sinirGrubu());

    await userEvent.click(sayac.getByRole("button", { name: "Artır" }));
    const uyari = await duyuruyuBekle();
    expect(uyari.textContent).toContain("8'den çok ajan aynı anda çalışacak.");
    expect(uyari.textContent).toContain("Sınır 9 olarak kaydedildi");

    await userEvent.click(within(uyari).getByRole("button", { name: "Anladım" }));
    expect(duyuru()).toBeNull();
    await userEvent.click(sayac.getByRole("button", { name: "Artır" }));
    expect(await sayac.findByText("10")).toBeTruthy();
    expect(duyuru()).toBeNull();
  });

  it("takes the warning back when the limit returns to eight", async () => {
    cekirdek.sinirlar = { max_running_turns: 8 };
    await hesaplariAc(claude({ status: "ready" }));
    const sayac = within(await sinirGrubu());

    await userEvent.click(sayac.getByRole("button", { name: "Artır" }));
    await duyuruyuBekle();
    await userEvent.click(sayac.getByRole("button", { name: "Azalt" }));

    await waitFor(() => expect(duyuru()).toBeNull());
  });

  it("keeps the old limit and gives the core's reason when it cannot be saved", async () => {
    cekirdek.kayitHatasi = new Error("disk dolu");
    await hesaplariAc(claude({ status: "ready" }));
    const sayac = within(await sinirGrubu());

    await userEvent.click(sayac.getByRole("button", { name: "Artır" }));

    expect(within(await screen.findByRole("alert")).getByText("disk dolu")).toBeTruthy();
    expect(sayac.getByText("4")).toBeTruthy();
  });

  it("reads the limit when another page led straight to the accounts", async () => {
    ac([claude({ status: "ready" })], "hesaplar");

    expect(within(await sinirGrubu()).getByText("4")).toBeTruthy();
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
        kotalar={kotalar}
        onYenidenTara={onYenidenTara}
        onGiris={onGiris}
        onSayfaAc={onSayfaAc}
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
    cekirdek.ayar = { ...YENI_KURULUM, shell_mode: "never_ask", file_mode: "ask_always" };
    ac();

    await sayfayaGit("Güvenlik ve izinler");

    await waitFor(() => expect(secili(secenek("Kabuk komutları", "Sorma"))).toBe("true"));
    expect(secili(secenek("Dosya yazma", "Her seferinde sor"))).toBe("true");
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("saves a mode as soon as it is picked and shows what the core then holds", async () => {
    ac();
    await guvenligiAc();

    await userEvent.click(secenek("Kabuk komutları", "Güvenli komutlara sorma"));

    await waitFor(() =>
      expect(secili(secenek("Kabuk komutları", "Güvenli komutlara sorma"))).toBe("true"),
    );
    expect(cekirdek.kayitlar()).toEqual([
      { ...YENI_KURULUM, shell_mode: "skip_safe_list", file_mode: "free_in_project" },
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
      .queryAllByText("Gevşetildi")
      .map((isaret) => isaret.closest(".srow2")?.querySelector("b")?.firstChild?.textContent);

  it("marks nothing in a new installation", async () => {
    ac();
    await guvenligiAc();

    expect(isaretliSatirlar()).toEqual([]);
  });

  it("marks nothing when both modes ask every time", async () => {
    cekirdek.ayar = { ...YENI_KURULUM, shell_mode: "ask_always", file_mode: "ask_always" };
    ac();
    await guvenligiAc();

    expect(isaretliSatirlar()).toEqual([]);
  });

  it("marks the shell mode the user loosens, not the file mode the core starts with", async () => {
    cekirdek.ayar = { ...YENI_KURULUM, shell_mode: "ask_always", file_mode: "ask_always" };
    ac();
    await guvenligiAc();

    await userEvent.click(secenek("Kabuk komutları", "Sorma"));
    await waitFor(() => expect(isaretliSatirlar()).toEqual(["Kabuk komutları"]));

    await userEvent.click(secenek("Dosya yazma", "Proje içinde serbest"));
    await waitFor(() => expect(cekirdek.ayar.file_mode).toBe("free_in_project"));
    expect(isaretliSatirlar()).toEqual(["Kabuk komutları"]);
  });

  it("does not undo what the island changed while the settings were open", async () => {
    ac();
    await guvenligiAc();
    cekirdek.ayar = { ...cekirdek.ayar, computer: "ask_every_action" };
    fireEvent.focus(window);
    await waitFor(() =>
      expect(secili(secenek("Ajanlar başka programlarda çalışabilsin", "Her eylemde sor"))).toBe(
        "true",
      ),
    );

    await userEvent.click(secenek("Kabuk komutları", "Güvenli komutlara sorma"));
    await waitFor(() => expect(cekirdek.ayar.shell_mode).toBe("skip_safe_list"));
    expect(cekirdek.ayar.computer).toBe("ask_every_action");
  });
});

describe("Ayarlar: what Codex may do", () => {
  const codexSecenegi = (ad: string) => screen.getByRole<HTMLInputElement>("radio", { name: ad });
  const pencere = () => screen.queryByRole("dialog");
  const pencerede = (dugme: string) =>
    userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: dugme }));
  const erisimler = () => cekirdek.kayitlar().map(({ codex }) => codex);

  it("shows what the core holds and warns before Codex asks less", async () => {
    ac();
    await guvenligiAc();
    expect(codexSecenegi("Her işlemde sor").checked).toBe(true);
    expect(codexSecenegi("Proje klasörüne yazsın").checked).toBe(true);

    await userEvent.click(codexSecenegi("Gerek görürse sor"));

    expect(screen.getByRole("dialog", { name: "Codex daha az sorsun mu?" })).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("İptal");
    expect(cekirdek.kayitlar()).toEqual([]);
    expect(codexSecenegi("Her işlemde sor").checked).toBe(true);
  });

  it.each(["İptal", "Kapat"])("keeps the stricter setting on %s", async (dugme) => {
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Hiç sorma"));
    await pencerede(dugme);

    expect(pencere()).toBeNull();
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("closes the warning with Escape and changes nothing", async () => {
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Her yere yazsın"));
    await userEvent.keyboard("{Escape}");

    expect(pencere()).toBeNull();
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("loosens after the second yes, marks it and says which commands the shell setting misses", async () => {
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Hiç sorma"));
    await pencerede("Yine de değiştir");

    await waitFor(() => expect(codexSecenegi("Hiç sorma").checked).toBe(true));
    expect(erisimler()).toEqual([{ approval: "never", write_scope: "project_folder" }]);
    expect(screen.getAllByText("Gevşetildi")).toHaveLength(2);
    expect(screen.getByText('Codex bunun dışında: aşağıda "Hiç sorma" seçili.')).toBeTruthy();
  });

  it("goes back to the default, and to anything stricter, without a warning", async () => {
    cekirdek.ayar.codex = { approval: "never", write_scope: "everywhere" };
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Gerek görürse sor"));
    await waitFor(() => expect(codexSecenegi("Gerek görürse sor").checked).toBe(true));
    const [soruya] = screen.getAllByRole("button", { name: "Varsayılana dön" });
    await userEvent.click(soruya as HTMLElement);
    await waitFor(() => expect(codexSecenegi("Her işlemde sor").checked).toBe(true));
    await userEvent.click(codexSecenegi("Yalnızca okusun"));
    await waitFor(() => expect(codexSecenegi("Yalnızca okusun").checked).toBe(true));

    expect(pencere()).toBeNull();
    expect(erisimler()).toEqual([
      { approval: "when_needed", write_scope: "everywhere" },
      { approval: "every_action", write_scope: "everywhere" },
      { approval: "every_action", write_scope: "read_only" },
    ]);
    expect(screen.queryByText("Gevşetildi")).toBeNull();
  });

  it("stops warning about the mildest loosening only when told to, until it is turned back on", async () => {
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Gerek görürse sor"));
    await userEvent.click(screen.getByRole("checkbox", { name: "Bu uyarıyı bir daha gösterme" }));
    await pencerede("Yine de değiştir");
    await waitFor(() => expect(codexSecenegi("Gerek görürse sor").checked).toBe(true));
    expect(cekirdek.ayar.codex_warning_hidden).toBe(true);

    await userEvent.click(codexSecenegi("Her işlemde sor"));
    await waitFor(() => expect(codexSecenegi("Her işlemde sor").checked).toBe(true));
    await userEvent.click(codexSecenegi("Gerek görürse sor"));
    await waitFor(() => expect(codexSecenegi("Gerek görürse sor").checked).toBe(true));
    expect(pencere()).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Uyarıyı yeniden aç" }));
    await waitFor(() => expect(cekirdek.ayar.codex_warning_hidden).toBe(false));
    expect(screen.queryByText("Gevşetme uyarısı")).toBeNull();
  });

  it.each([
    ["Hiç sorma", "Codex hiç sormasın mı?"],
    ["Her yere yazsın", "Codex her yere yazabilsin mi?"],
  ])("warns about %s every time, whatever was hidden", async (ad, baslik) => {
    cekirdek.ayar.codex_warning_hidden = true;
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi(ad));

    expect(screen.getByRole("dialog", { name: baslik })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(cekirdek.kayitlar()).toEqual([]);
  });

  it("shows the strict setting still holding when the core refuses the change", async () => {
    cekirdek.kayitHatasi = new Error("the event store failed");
    ac();
    await guvenligiAc();

    await userEvent.click(codexSecenegi("Hiç sorma"));
    await pencerede("Yine de değiştir");

    await screen.findByRole("alert");
    expect(codexSecenegi("Her işlemde sor").checked).toBe(true);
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
        ...YENI_KURULUM,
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
