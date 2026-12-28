import { render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ORNEK_TARAYICI } from "../ajanTarayicisi/ornekTarayici";
import { Ayarlar, type AyarlarCekirdegi, type CanliSayfa } from "../ayarlar/Ayarlar";
import { YEREL_MODELLER } from "../ayarlar/ornekVeri";
import { ORNEK_KASA } from "../girisKasasi/ornekKasa";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { McpServer } from "../protokol/uretilen/McpServer";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { PolicyLimits } from "../protokol/uretilen/PolicyLimits";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { AjanDurumuKarti } from "../sohbet/AjanDurumuKarti";
import { ajanSatiri } from "../sohbet/IlkAcilis";
import { ceviriler as sohbet } from "../sohbet/metinler";
import { TasarimKipi } from "../uygulama/TasarimKipi";
import { ACIK_AYAR } from "../vault/sahteVault";
import { type Kilit, PolitikaBaglami, SINIRSIZ, useKilitler } from "./kilitler";
import { ceviriler } from "./metinler";
import { BOZUK_POLITIKA, EN_SIKI, ORNEK_POLITIKA, POLITIKA_YOK } from "./ornekPolitika";
import css from "./politika.css?raw";

const etkin = (sinirlar: Partial<PolicyLimits>): PolicyReport => ({
  ...ORNEK_POLITIKA,
  limits: { ...SINIRSIZ, ...sinirlar },
});

const SUNUCU: McpServer = {
  id: "s1",
  name: "vault-arama",
  endpoint: { kind: "command", command: "npx", args: ["-y", "vault-arama"] },
  variables: [],
  fingerprint: "f1",
  approval: "approved",
  enabled: false,
  last_trial: null,
  account: "none",
};

/** The core with a policy file; `sonraki` is what it finds when it reads the file again. */
class SahteCekirdek implements AyarlarCekirdegi {
  readonly istekler: Request[] = [];
  politika = POLITIKA_YOK;
  sonraki: PolicyReport | Error = POLITIKA_YOK;
  ayar: PermissionConfig = {
    shell_mode: "ask_always",
    file_mode: "free_in_project",
    rules: [{ pattern: "git push *", decision: "ask" }],
    codex: { approval: "every_action", write_scope: "project_folder" },
    codex_warning_hidden: false,
    saved_rules_on: false,
    secret_files_unasked: false,
    spoken_harm_unasked: false,
    spoken_search_unasked: false,
    opened: [],
    computer: "off",
  };

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "get_policy":
        return { type: "policy", policy: this.politika };
      case "read_policy_again":
        if (this.sonraki instanceof Error) {
          throw this.sonraki;
        }
        this.politika = this.sonraki;
        return { type: "policy", policy: this.politika };
      case "get_permission_settings":
        return { type: "permission_settings", settings: structuredClone(this.ayar) };
      case "get_workspace_settings":
        return {
          type: "workspace_settings",
          settings: {
            worktree_per_session: false,
            moving_chats_on: false,
            skill_suggestions_on: false,
          },
        };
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
      case "local_api":
        return {
          type: "local_api",
          reply: { kind: "state", state: { on: false, address: null, keys: [] } },
        };
      case "list_saved_rules":
        return { type: "saved_rules", rules: [] };
      case "get_vault_settings":
        return { type: "vault_settings", settings: ACIK_AYAR, folder: "C:\\vault" };
      case "mcp":
        return { type: "mcp", reply: { kind: "servers", servers: [SUNUCU] } };
      default:
        return { type: "accepted" };
    }
  };

  sayisi(method: Request["method"]): number {
    return this.istekler.filter((istek) => istek.method === method).length;
  }
}

let cekirdek: SahteCekirdek;
const onYenidenTara = vi.fn();

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  onYenidenTara.mockClear();
});

function ac(politika: PolicyReport, ilkSayfa: CanliSayfa, raporlar: AgentReport[] = []) {
  cekirdek.politika = politika;
  render(
    <Ayarlar
      cekirdek={cekirdek}
      kabuk={{ acilistaBaslat: async () => false, acilistaBaslatAyarla: async () => {} }}
      ajanRaporlari={raporlar}
      kotalar={new Map()}
      onYenidenTara={onYenidenTara}
      onGiris={() => {}}
      onSayfaAc={() => {}}
      yerelDurum={{
        yerel: { ...YEREL_MODELLER, find: false, models: [], locked_by_policy: true },
        araniyor: false,
        tara: async () => {},
        aramayiAyarla: async () => {},
        modeliAyarla: async () => {},
      }}
      tema="phoenix"
      onTema={() => {}}
      ilkSayfa={ilkSayfa}
      onKapat={() => {}}
    />,
  );
}

/** The security page reads its settings when the user goes to it. */
async function guvenligiAc(politika: PolicyReport): Promise<void> {
  ac(politika, "genel");
  const menu = within(screen.getByRole("navigation"));
  await userEvent.click(menu.getByRole("button", { name: "Güvenlik ve izinler" }));
  await screen.findByRole("group", { name: "Kabuk komutları" });
}

const dugme = (ad: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name: ad });
const anahtar = (ad: string) => screen.findByRole<HTMLButtonElement>("switch", { name: ad });

/** What a screen reader says after the control's name. */
function nedeni(oge: HTMLElement): string {
  return (oge.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((kimlik) => document.getElementById(kimlik)?.textContent)
    .join(" ");
}

function kapaliVeNedenli(oge: HTMLButtonElement | HTMLInputElement, neden: string): void {
  expect(oge.disabled, oge.outerHTML).toBe(true);
  expect(nedeni(oge)).toContain(neden);
}

describe("the locks", () => {
  const kilitliler = (politika: PolicyReport | null) => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PolitikaBaglami value={politika}>{children}</PolitikaBaglami>
    );
    const { result } = renderHook(useKilitler, { wrapper });
    return Object.entries(result.current)
      .filter(([, neden]) => neden !== null)
      .map(([ad]) => ad);
  };

  /** A limit the core adds does not compile here until it is told which row it locks. */
  const SATIRLAR: { [Ad in keyof PolicyLimits]: Kilit[] } = {
    shell_mode: ["kabuk"],
    file_mode: ["dosya"],
    codex: ["codexOnay", "codexYazma"],
    allow_rules: ["izinKurali"],
    saved_rules: ["kayit"],
    providers: ["saglayici", "yerel"],
    moving_chats: ["tasima"],
    vault_for_agents: ["vault"],
    memory_for_agents: ["hafiza"],
    mcp_servers: ["mcp"],
    merge_queue: ["kuyruk"],
    remote_access: ["uzak"],
    triggers: ["tetikleyici"],
    routines: ["rutin"],
    plugins: ["eklenti"],
    computer_use: ["bilgisayar"],
    agent_browser: ["ajanTarayicisi"],
    local_api: ["yerelApi"],
    web_page: ["webSayfasi"],
    bridge: ["kopru"],
    finish_notice: ["bitisBildirimi"],
    watcher: ["gozlemci"],
    network: ["ag"],
  };

  it.each(Object.entries(SATIRLAR))("%s locks its own rows and no other", (ad, satirlar) => {
    const anahtari = ad as keyof PolicyLimits;
    expect(kilitliler(etkin({ [anahtari]: EN_SIKI[anahtari] }))).toEqual(satirlar);
  });

  it("are none without a policy file, and all while it is not understood", () => {
    expect(kilitliler(null)).toEqual([]);
    expect(kilitliler(POLITIKA_YOK)).toEqual([]);
    expect(kilitliler(etkin({}))).toEqual([]);
    expect(kilitliler(BOZUK_POLITIKA)).toEqual(Object.values(SATIRLAR).flat());
  });
});

describe("the security page", () => {
  it("says that the settings for commands and files hold for all three agents", async () => {
    await guvenligiAc(POLITIKA_YOK);
    expect(screen.getAllByText("Claude, Codex ve Gemini için ortak.")).toHaveLength(2);
  });

  it("is as it always was without a policy file", async () => {
    await guvenligiAc(POLITIKA_YOK);

    expect(screen.queryByText(/politika/i)).toBeNull();
    expect(document.querySelector(".pol-serit, .pol-neden, .pol-kapali")).toBeNull();
    expect(dugme("Sorma").disabled).toBe(false);
    expect(cekirdek.sayisi("get_policy")).toBe(1);
  });

  it("says that a file is in effect, where it is, and what it locks", async () => {
    await guvenligiAc(
      etkin({
        shell_mode: "skip_safe_list",
        file_mode: "ask_always",
        codex: { approval: "every_action", write_scope: "project_folder" },
        saved_rules: false,
        providers: ["claude"],
        moving_chats: false,
        vault_for_agents: false,
        mcp_servers: false,
      }),
    );

    const serit = within(screen.getByRole("region", { name: "Politika dosyası etkin" }));
    expect(serit.getByText("C:\\ProgramData\\Phoenix\\policy.json")).toBeTruthy();
    expect(serit.queryByRole("button")).toBeNull();

    const kabukNedeni = 'Politika en yüksek modu "Güvenli komutlara sorma" ile sınırlar.';
    for (const ad of ["Güvenli komutlara sorma", "Sorma"]) {
      kapaliVeNedenli(dugme(ad), kabukNedeni);
    }
    kapaliVeNedenli(
      dugme("Proje içinde serbest"),
      'Politika en yüksek modu "Her seferinde sor" ile sınırlar.',
    );
    kapaliVeNedenli(
      screen.getByRole<HTMLInputElement>("radio", { name: "Hiç sorma" }),
      'Politika en çok "Her işlemde sor" seçimine izin verir.',
    );
    kapaliVeNedenli(
      screen.getByRole<HTMLInputElement>("radio", { name: "Her yere yazsın" }),
      'Politika en çok "Proje klasörüne yazsın" seçimine izin verir.',
    );
    kapaliVeNedenli(
      await anahtar("İzin kartından kural kaydetmeye izin ver"),
      "Politika izin kaydetmeyi kapatır.",
    );
    expect(screen.getByText("Politika yalnızca bu sağlayıcılara izin verir.")).toBeTruthy();
    expect(screen.getByText("Claude Code").className).toBe("pill");
    expect(screen.queryByText("Codex CLI")).toBeNull();
    const yuzeyler = screen.getByRole("region", { name: "Politikanın kapsadığı yüzeyler" });
    const satirlar = within(yuzeyler).getAllByRole<HTMLButtonElement>("switch");
    expect(satirlar.map((satir) => satir.getAttribute("aria-label"))).toEqual([
      "MCP sunucuları",
      "Sohbet taşıma",
      "Vault'un ajanlara açılması",
    ]);
    for (const satir of satirlar) {
      expect(satir.disabled).toBe(true);
      expect(satir.getAttribute("aria-checked")).toBe("false");
      expect(nedeni(satir)).toMatch(/^Politika /);
    }
  });

  it("draws no row for what this version does not have, however the file locks it", async () => {
    await guvenligiAc(
      etkin({
        remote_access: false,
        triggers: false,
        routines: false,
        plugins: false,
        network: "off",
      }),
    );

    expect(await screen.findByText("Politika dosyası etkin")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Politikanın kapsadığı yüzeyler" })).toBeNull();
    for (const ad of ["Uzak erişim", "Rutinler", "Ağ erişimi"]) {
      expect(screen.queryByText(ad)).toBeNull();
    }
  });

  it("says where and what is wrong with a file it does not understand", async () => {
    await guvenligiAc(BOZUK_POLITIKA);

    const serit = screen.getByRole("region", { name: "Politika dosyası okunamadı" });
    expect(serit.textContent).toContain(
      "C:\\ProgramData\\Phoenix\\policy.json · satır 14: JSON yazımı hatalı",
    );
    kapaliVeNedenli(dugme("Sorma"), "En sıkı varsayılan.");
    kapaliVeNedenli(dugme("Proje içinde serbest"), "En sıkı varsayılan.");
    expect(
      screen.getByText("En sıkı varsayılan. Politika hiçbir sağlayıcıya izin vermez."),
    ).toBeTruthy();
  });

  it("names no line and no path where there is none", async () => {
    await guvenligiAc({
      ...BOZUK_POLITIKA,
      path: "",
      state: { kind: "broken", problem: "place_unknown", line: null },
    });

    const serit = screen.getByRole("region", { name: "Politika dosyası okunamadı" });
    expect(within(serit).getByRole("status").textContent).toBe(
      "Politika dosyası okunamadıdosyanın yeri sistemden öğrenilemedi",
    );
  });

  it("reads the file again and shows what is left of the settings then", async () => {
    await guvenligiAc(BOZUK_POLITIKA);
    cekirdek.sonraki = POLITIKA_YOK;
    cekirdek.ayar.shell_mode = "never_ask";

    await userEvent.click(dugme("Yeniden oku"));

    await waitFor(() => expect(dugme("Sorma").getAttribute("aria-pressed")).toBe("true"));
    expect(dugme("Sorma").disabled).toBe(false);
    expect(document.querySelector(".pol-serit, .pol-neden")).toBeNull();
    // Which agents may work has changed too.
    expect(onYenidenTara).toHaveBeenCalledOnce();
  });

  it("stays locked and says why when the core could not read again", async () => {
    await guvenligiAc(BOZUK_POLITIKA);
    cekirdek.sonraki = new Error("bağlantı koptu");

    await userEvent.click(dugme("Yeniden oku"));

    expect((await screen.findByRole("alert")).textContent).toBe("Ayarlar okunamadıbağlantı koptu");
    expect(dugme("Sorma").disabled).toBe(true);
    expect(dugme("Yeniden oku").disabled).toBe(false);
  });

  it("lets a rule ask or refuse, but not allow, where the file says so", async () => {
    await guvenligiAc(etkin({ allow_rules: false }));
    const neden = 'Politika "İzin ver" seçeneğine izin vermez.';
    await userEvent.click(dugme(/^Komut kuralları/));

    await userEvent.click(dugme("Kural ekle"));
    kapaliVeNedenli(dugme("İzin ver"), neden);
    expect(dugme("Yasakla").disabled).toBe(false);

    await userEvent.click(dugme(/git push/));
    const menu = within(screen.getByRole("menu"));
    kapaliVeNedenli(
      menu.getByRole<HTMLButtonElement>("menuitemradio", { name: "İzin ver" }),
      neden,
    );
    expect(menu.getByRole<HTMLButtonElement>("menuitemradio", { name: "Yasakla" }).disabled).toBe(
      false,
    );
  });
});

describe("the other pages", () => {
  it("lock moving a chat to another provider", async () => {
    ac(etkin({ moving_chats: false }), "genel");

    const ad = "Sohbeti başka sağlayıcıya taşıma";
    await waitFor(async () => expect((await anahtar(ad)).disabled).toBe(true));
    kapaliVeNedenli(await anahtar(ad), "Politika sohbet taşımayı kapatır.");
    expect(screen.getAllByRole<HTMLButtonElement>("switch", { checked: false })).toHaveLength(3);
    expect(screen.getAllByRole("switch").filter((oge) => nedeni(oge) !== "")).toHaveLength(1);
  });

  it("lock what agents may do with the vault, and leave the vault to the user", async () => {
    ac(etkin({ vault_for_agents: false }), "vault");

    for (const ad of [
      "Ajanlar vault'u okuyabilsin",
      "Komut çalıştırabilen ajan da vault'u okuyabilsin",
      "Ajanlar vault'a yazabilsin",
    ]) {
      kapaliVeNedenli(await anahtar(ad), "Politika vault'u ajanlara kapatır.");
    }
    expect((await anahtar("Vault'u kullan")).disabled).toBe(false);
  });

  it("lock turning an MCP server on and trying it", async () => {
    ac(etkin({ mcp_servers: false }), "mcp");

    kapaliVeNedenli(await anahtar("vault-arama"), "Politika MCP sunucularını kapatır.");
    kapaliVeNedenli(dugme("vault-arama: dene"), "Politika MCP sunucularını kapatır.");
  });

  it("lock the search for local models", async () => {
    ac(etkin({ providers: ["claude", "codex"] }), "hesaplar");

    kapaliVeNedenli(
      await anahtar("Bilgisayardaki modelleri otomatik bul"),
      "Politika yerel modellere izin vermez.",
    );
  });

  it("show an account that is not allowed without a next step", async () => {
    ac(etkin({ providers: ["claude", "local"] }), "hesaplar", [
      { agent: "codex", state: { status: "not_allowed" }, version: "0.179.0" },
    ]);

    const satir = await screen.findByRole("group", { name: "Codex CLI" });
    expect(satir.textContent).toContain("0.179.0 · politika izin vermiyor");
    expect(satir.textContent).not.toContain("Bağlanınca");
    expect(within(satir).queryByRole("button")).toBeNull();
  });
});

describe("an agent that the policy file does not allow", () => {
  it("is told of in the chat, with nothing to press", () => {
    render(<AjanDurumuKarti ajan="codex" durum={{ status: "not_allowed" }} />);

    const kart = screen.getByRole("alert");
    expect(kart.textContent).toBe(
      "Codex CLI kullanılamazBu bilgisayarın politika dosyası bu sağlayıcıya izin vermiyor.",
    );
    expect(within(kart).queryByRole("button")).toBeNull();
  });

  it("is told of on the first page", () => {
    const rapor: AgentReport = {
      agent: "claude",
      state: { status: "not_allowed" },
      version: "2.1.332",
    };
    expect(ajanSatiri(rapor, sohbet.tr, ceviriler.tr)).toMatchObject({
      durum: "idle",
      durumMetni: "politika izin vermiyor",
    });
  });
});

describe("the design's frames", () => {
  const grup = (ad: string) => within(screen.getByRole("region", { name: ad }));

  it("draw a policy in effect with every surface", () => {
    render(<TasarimKipi ekran="ayarlar-politika" />);

    expect(screen.getByRole("region", { name: "Politika dosyası etkin" })).toBeTruthy();
    expect(dugme("Sorma").disabled).toBe(true);
    expect(dugme("Proje içinde serbest").disabled).toBe(false);
    expect(dugme("Sor").getAttribute("aria-pressed")).toBe("true");
    expect(nedeni(dugme("Sor"))).toBe('Politika "Açık" seçeneğine izin vermez.');
    const yuzeyler = grup("Politikanın kapsadığı yüzeyler").getAllByRole<HTMLButtonElement>(
      "switch",
    );
    expect(
      yuzeyler.map((oge) => [
        oge.getAttribute("aria-label"),
        oge.disabled,
        oge.getAttribute("aria-checked"),
      ]),
    ).toEqual([
      ["Uzak erişim", true, "false"],
      ["Tetikleyiciler", true, "false"],
      ["Rutinler", false, "false"],
      ["MCP sunucuları", false, "true"],
      ["Eklentiler", false, "true"],
    ]);
    expect(screen.getByText(/yalnızca dosyayı düzenleyen değiştirebilir/)).toBeTruthy();
    expect(screen.queryByText("Sırları maskele")).toBeNull();
  });

  it("draw a policy that is not understood with everything locked", () => {
    render(<TasarimKipi ekran="ayarlar-politika-bozuk" />);

    expect(dugme("Yeniden oku")).toBeTruthy();
    for (const oge of [
      ...grup("Politikanın kapsadığı yüzeyler").getAllByRole<HTMLButtonElement>("switch"),
      ...["Kabuk komutları", "Dosya yazma", "Ağ erişimi"].flatMap((ad) =>
        within(screen.getByRole("group", { name: ad })).getAllByRole<HTMLButtonElement>("button"),
      ),
    ]) {
      kapaliVeNedenli(oge, "En sıkı varsayılan.");
    }
    expect(dugme("Kapalı").getAttribute("aria-pressed")).toBe("true");
  });
});

// The test page draws nothing, so the rules are read; the widths were measured in the browser.
it("a long path wraps instead of widening the page", () => {
  const kural = (secici: string) => css.slice(css.indexOf(`${secici} {`)).split("}", 1)[0];

  expect(kural(".pol-ne .mono")).toContain("overflow-wrap: anywhere");
  expect(kural(".pol-ne .mono")).toContain("white-space: normal");
  expect(kural(".pol-serit")).toContain("flex-wrap: wrap");
});
