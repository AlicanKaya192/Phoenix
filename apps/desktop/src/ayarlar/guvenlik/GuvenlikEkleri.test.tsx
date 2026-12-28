import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ORNEK_TARAYICI } from "../../ajanTarayicisi/ornekTarayici";
import { ORNEK_KASA } from "../../girisKasasi/ornekKasa";
import { KAPSAYICI_YOK } from "../../kapsayici/ornekKapsayici";
import { ORNEK_POLITIKA, POLITIKA_YOK } from "../../politika/ornekPolitika";
import type { AuditFinding } from "../../protokol/uretilen/AuditFinding";
import type { PermissionConfig } from "../../protokol/uretilen/PermissionConfig";
import type { Request } from "../../protokol/uretilen/Request";
import type { ResponseBody } from "../../protokol/uretilen/ResponseBody";
import type { SavedRule } from "../../protokol/uretilen/SavedRule";
import { Ayarlar, type AyarlarCekirdegi, type AyarlarKabuk } from "../Ayarlar";

const SIMDI = new Date(2026, 11, 22, 14, 20);
const DAKIKA_MS = 60_000;
const SAAT_MS = 60 * DAKIKA_MS;

const SAGLAM: AuditFinding[] = [
  { check: "loopback_only", state: "passed" },
  { check: "store_encrypted", state: "passed" },
  { check: "data_folder_closed", state: "passed" },
  { check: "shell_commands", mode: "ask_always", state: "passed" },
  { check: "file_changes", mode: "free_in_project", state: "passed" },
  {
    check: "codex",
    access: { approval: "every_action", write_scope: "project_folder" },
    state: "passed",
  },
  { check: "saved_rules", on: false, count: 0, state: "passed" },
  { check: "moving_chats", on: false, state: "passed" },
  { check: "vault_for_agents", read: false, commands: false, write: false, state: "passed" },
  {
    check: "memory",
    on: false,
    merging: false,
    past_sessions: false,
    keeps_unasked: false,
    across_projects: false,
    state: "passed",
  },
];

function izin(pattern: string, kalanMs: number, ek: Partial<SavedRule> = {}): SavedRule {
  return {
    id: `id-${pattern}`,
    project: "C:\\kod\\Odyssey",
    tool: "Bash",
    pattern,
    expires_at_ms: SIMDI.getTime() + kalanMs,
    ...ek,
  };
}

/** The core's kept answers, settings and audit; a method in `reddedilen` fails with its reason. */
class SahteCekirdek implements AyarlarCekirdegi {
  readonly istekler: Request[] = [];
  readonly reddedilen = new Map<Request["method"], string>();
  izinler: SavedRule[] = [];
  bulgular = SAGLAM;
  politika = POLITIKA_YOK;
  ayar: PermissionConfig = {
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

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    const neden = this.reddedilen.get(istek.method);
    if (neden) {
      throw new Error(neden);
    }
    switch (istek.method) {
      case "get_permission_settings":
        return { type: "permission_settings", settings: structuredClone(this.ayar) };
      case "set_permission_settings":
        this.ayar = structuredClone(istek.params.settings);
        return { type: "accepted" };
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
        return { type: "container", reply: { kind: "state", state: KAPSAYICI_YOK } };
      case "local_api":
        return {
          type: "local_api",
          reply: { kind: "state", state: { on: false, address: null, keys: [] } },
        };
      case "list_saved_rules":
        return { type: "saved_rules", rules: [...this.izinler] };
      case "remove_saved_rule":
        this.izinler = this.izinler.filter(({ id }) => id !== istek.params.id);
        return { type: "accepted" };
      case "audit_security":
        return {
          type: "security_audit",
          audit: { at_ms: SIMDI.getTime(), findings: this.bulgular },
        };
      case "diagnostic_package":
        return { type: "diagnostic_package", text: '{"events": []}' };
      case "get_policy":
        return { type: "policy", policy: this.politika };
      default:
        throw new Error(`unexpected request ${istek.method}`);
    }
  };

  sayisi(method: Request["method"]): number {
    return this.istekler.filter((istek) => istek.method === method).length;
  }
}

let cekirdek: SahteCekirdek;
let tanilamaKaydet: ReturnType<typeof vi.fn<(metin: string) => Promise<boolean>>>;

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  tanilamaKaydet = vi.fn(async () => true);
});

async function guvenligiAc(kabukEki: Partial<AyarlarKabuk> = { tanilamaKaydet }): Promise<void> {
  render(
    <Ayarlar
      cekirdek={cekirdek}
      kabuk={{
        acilistaBaslat: async () => false,
        acilistaBaslatAyarla: async () => {},
        ...kabukEki,
      }}
      ajanRaporlari={null}
      kotalar={new Map()}
      onYenidenTara={() => {}}
      onGiris={() => {}}
      onSayfaAc={() => {}}
      simdi={() => SIMDI}
      tema="phoenix"
      onTema={() => {}}
      onKapat={() => {}}
    />,
  );
  await sayfayaGit("Güvenlik ve izinler");
  await screen.findByRole("switch", { name: ANAHTAR });
}

const ANAHTAR = "İzin kartından kural kaydetmeye izin ver";
const anahtar = () => screen.getByRole("switch", { name: ANAHTAR });
const sayfayaGit = (ad: string) =>
  userEvent.click(within(screen.getByRole("navigation")).getByRole("button", { name: ad }));
const dugme = (ad: string) => screen.getByRole("button", { name: ad });
const maddeler = () =>
  within(screen.getByRole("list", { name: "Güvenlik denetimi" }))
    .getAllByRole("listitem")
    .map((oge) => oge.textContent);

describe("Kayıtlı izinler", () => {
  it("is off and lists nothing in a new installation", async () => {
    await guvenligiAc();

    expect(anahtar().getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("Gevşetildi")).toBeNull();
  });

  it("turns on through the core, keeps the other settings and is then marked as loosened", async () => {
    cekirdek.ayar.shell_mode = "ask_always";
    cekirdek.ayar.rules = [{ pattern: "git push *", decision: "ask" }];
    const onceki = structuredClone(cekirdek.ayar);
    await guvenligiAc();

    await userEvent.click(anahtar());

    await waitFor(() => expect(anahtar().getAttribute("aria-checked")).toBe("true"));
    expect(cekirdek.ayar).toEqual({ ...onceki, saved_rules_on: true });
    expect(screen.getByText("Gevşetildi")).toBeTruthy();
  });

  it("asks before secrets and spoken harm until the user turns each off", async () => {
    await guvenligiAc();
    for (const [ad, alan] of [
      ["Anahtar ve parola dosyaları okunmadan önce", "secret_files_unasked"],
      ["Sesle istenen silme, ödeme ve gönderme", "spoken_harm_unasked"],
      ["Sesli sohbette web araması", "spoken_search_unasked"],
    ] as const) {
      const dugme = () => screen.getByRole("switch", { name: ad });
      expect(dugme().getAttribute("aria-checked")).toBe("true");
      await userEvent.click(dugme());
      await waitFor(() => expect(dugme().getAttribute("aria-checked")).toBe("false"));
      expect(cekirdek.ayar[alan]).toBe(true);
    }
    expect(screen.getAllByText("Gevşetildi")).toHaveLength(3);
  });

  it("lists each permission with its shell, project and time left", async () => {
    cekirdek.ayar.saved_rules_on = true;
    cekirdek.izinler = [
      izin("pytest *", 24 * SAAT_MS - 1),
      izin("git *", SAAT_MS, { tool: "PowerShell", project: "/home/biri/kod/phoenix/" }),
      izin("npm run lint", 90_000),
    ];
    await guvenligiAc();

    expect(await screen.findByText("Kayıtlı 3 izin")).toBeTruthy();
    expect(screen.getAllByRole("row").map((satir) => satir.textContent)).toEqual([
      "KalıpAraçProjeSüre",
      "pytest *KabukOdyssey23 saat kaldıKaldır",
      "git *PowerShellphoenix1 saat kaldıKaldır",
      "npm run lintKabukOdyssey2 dk kaldıKaldır",
    ]);
    expect(screen.queryByText(/uygulanmıyor/)).toBeNull();
  });

  it("does not show one that ran out since the core was asked", async () => {
    cekirdek.izinler = [izin("pytest *", SAAT_MS), izin("git *", 0)];
    await guvenligiAc();

    expect(await screen.findByText("Kayıtlı 1 izin")).toBeTruthy();
    expect(screen.queryByText("git *")).toBeNull();
  });

  it("says that kept permissions are not applied while the switch is off", async () => {
    cekirdek.izinler = [izin("pytest *", SAAT_MS)];
    await guvenligiAc();

    expect(await screen.findByText("anahtar kapalı: şu an uygulanmıyor")).toBeTruthy();
  });

  it("removes the one the user picks and shows what the core then holds", async () => {
    cekirdek.izinler = [izin("pytest *", 2 * SAAT_MS), izin("git *", SAAT_MS)];
    await guvenligiAc();

    await userEvent.click(await screen.findByRole("button", { name: "Kaldır: pytest *" }));

    expect(await screen.findByText("Kayıtlı 1 izin")).toBeTruthy();
    expect(cekirdek.izinler.map(({ pattern }) => pattern)).toEqual(["git *"]);
    expect(screen.queryByText("pytest *")).toBeNull();
  });

  it("keeps the permission in the list and gives the reason when it cannot be removed", async () => {
    cekirdek.izinler = [izin("pytest *", SAAT_MS)];
    cekirdek.reddedilen.set("remove_saved_rule", "the event store failed");
    await guvenligiAc();

    await userEvent.click(await screen.findByRole("button", { name: "Kaldır: pytest *" }));

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toBe("İzin kaldırılamadıthe event store failed");
    expect(screen.getByText("pytest *")).toBeTruthy();
  });

  it("says so when the list cannot be read", async () => {
    cekirdek.reddedilen.set("list_saved_rules", "the event store failed");
    await guvenligiAc();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Kayıtlı izinler okunamadıthe event store failed",
    );
  });
});

describe("Güvenlik denetimi", () => {
  it("asks the core only when the user presses the button", async () => {
    await guvenligiAc();

    expect(screen.getByText("Henüz denetlenmedi")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Güvenlik denetimi" })).toBeNull();
    expect(cekirdek.sayisi("audit_security")).toBe(0);

    await userEvent.click(dugme("Şimdi denetle"));

    expect(await screen.findByText("Son denetim: bugün 14:20")).toBeTruthy();
    expect(cekirdek.sayisi("audit_security")).toBe(1);
    expect(screen.getByText("10 madde · 0 uyarı")).toBeTruthy();
    expect(maddeler()).toEqual([
      "Çekirdek yalnızca 127.0.0.1'i dinliyor",
      "Kayıt şifreli",
      "Kural ve kayıt klasörü ajanlara kapalıklasörün adı geçen çağrılar reddedilir",
      "Kabuk komutları: her seferinde soryeni kurulumdaki ayar",
      "Dosya yazma: proje içinde serbestyeni kurulumdaki ayar",
      "Codex: her işlemde sor, proje klasörüne yazsınyeni kurulumdaki ayar",
      "Kayıtlı izinler: kapalıyeni kurulumdaki ayar",
      "Sohbeti başka sağlayıcıya taşıma: kapalıyeni kurulumdaki ayar",
      "Ajanlar ve vault: kapalıyeni kurulumdaki ayar",
      "Ajan hafızası: kapalıyeni kurulumdaki ayar",
    ]);
  });

  it("counts and names what is loosened, wrong or could not be looked at", async () => {
    cekirdek.bulgular = [
      { check: "loopback_only", state: "failed" },
      { check: "store_encrypted", state: "unchecked" },
      { check: "data_folder_closed", state: "failed" },
      { check: "shell_commands", mode: "never_ask", state: "loosened" },
      { check: "file_changes", mode: "ask_always", state: "stricter" },
      {
        check: "codex",
        access: { approval: "never", write_scope: "everywhere" },
        state: "loosened",
      },
      { check: "saved_rules", on: true, count: 2, state: "loosened" },
      { check: "moving_chats", on: true, state: "loosened" },
      { check: "vault_for_agents", read: true, commands: false, write: true, state: "loosened" },
      {
        check: "memory",
        on: true,
        merging: true,
        past_sessions: true,
        keeps_unasked: false,
        across_projects: false,
        state: "loosened",
      },
      { check: "mcp_servers", count: 2, state: "loosened" },
      { check: "merge_queues", count: 1, state: "loosened" },
    ];
    await guvenligiAc();

    await userEvent.click(dugme("Şimdi denetle"));

    expect(await screen.findByText("12 madde · 11 uyarı · 8 ayar gevşetildi")).toBeTruthy();
    expect(maddeler()).toEqual([
      "Çekirdek başka bilgisayarların ulaşabileceği bir adresi dinliyor",
      "Kaydın şifreli olup olmadığına bakılamadı",
      "Kural ve kayıt klasörü ajanlara açık",
      "Kabuk komutları: sormagevşetildiAyara git",
      "Dosya yazma: her seferinde soryeni kurulumdakinden sıkı",
      "Codex: hiç sorma, her yere yazsıngevşetildi · hiçbir işlem sorulmazAyara git",
      "Kayıtlı izinler: açıkgevşetildi · 2 geçerli izinAyara git",
      "Sohbeti başka sağlayıcıya taşıma: açıkgevşetildi · Genel",
      "Ajanlar ve vault: açıkgevşetildi · Ajanlar vault'a yazabilsin",
      "Ajan hafızası: açıkgevşetildi · Otomatik birleştirme · önceki oturumlar açık",
      "2 MCP sunucusu açıkgevşetildi · MCP sunucuları",
      "Birleştirme kuyruğu 1 projede açıkgevşetildi",
    ]);
  });

  it("names each search for secrets, question and lock the user turned off", async () => {
    cekirdek.bulgular = [
      {
        check: "agent_browser",
        on: true,
        sites: 1,
        asks: false,
        writes_secrets: true,
        state: "loosened",
      },
      {
        check: "memory",
        on: true,
        merging: false,
        past_sessions: false,
        keeps_unasked: true,
        across_projects: true,
        state: "loosened",
      },
      { check: "secret_scans", memory: false, vault: true, backups: false, state: "loosened" },
      { check: "backups_encrypted", on: false, state: "loosened" },
    ];
    await guvenligiAc();

    await userEvent.click(dugme("Şimdi denetle"));

    await waitFor(() =>
      expect(maddeler()).toEqual([
        "Ajan tarayıcısı: açıkgevşetildi · Her yeni site sorulur: kapalı · Parola, kod ve ödeme alanlarına yazmaAyara git",
        "Ajan hafızası: açıkgevşetildi · Hafızaya yazmadan önce sana sorulsun: kapalı · Projeler arası arama",
        "Sır taraması: kapalıgevşetildi · Hafıza · Yedek ve anlık görüntü",
        "Yedek ve anlık görüntü, şifreleme: kapalıgevşetildi",
      ]),
    );
  });

  it("tells when the key to the backups was exported, which is no loosened setting", async () => {
    const an = new Date(2026, 11, 17, 9, 5).getTime();
    cekirdek.bulgular = [{ check: "backup_key", exported_at_ms: null, state: "passed" }];
    await guvenligiAc();
    await userEvent.click(dugme("Şimdi denetle"));
    await waitFor(() => expect(maddeler()).toEqual(["Yedeklerin anahtarıdışa aktarılmadı"]));

    cekirdek.bulgular = [{ check: "backup_key", exported_at_ms: an, state: "loosened" }];
    await userEvent.click(dugme("Şimdi denetle"));

    await waitFor(() =>
      expect(maddeler()).toEqual(["Yedeklerin anahtarıdışa aktarıldı: 17 Aralık 09:05"]),
    );
    expect(screen.getByText("1 madde · 1 uyarı")).toBeTruthy();
  });

  it.each([
    [{ kind: "absent" }, "passed", "Politika dosyası yokayarları yalnızca sen belirliyorsun", 0],
    [{ kind: "active" }, "stricter", "Politika dosyası etkinayarların üst sınırını belirliyor", 0],
    [
      { kind: "broken", problem: "key_unknown", line: 4 },
      "failed",
      "Politika dosyası okunamadısatır 4: tanınmayan anahtar · en sıkı varsayılan geçerli",
      1,
    ],
  ] as const)("tells of a policy file: %j", async (found, state, metin, uyari) => {
    cekirdek.bulgular = [{ check: "policy_file", found, state }];
    await guvenligiAc();

    await userEvent.click(dugme("Şimdi denetle"));

    await waitFor(() => expect(maddeler()).toEqual([metin]));
    expect(screen.getByText(`1 madde · ${uyari} uyarı`)).toBeTruthy();
  });

  it("warns that this account may change the policy file, and what really guards it", async () => {
    cekirdek.bulgular = [{ check: "policy_file_protected", state: "loosened" }];
    await guvenligiAc();
    await userEvent.click(dugme("Şimdi denetle"));

    await waitFor(() =>
      expect(maddeler()).toEqual([
        "Politika dosyasını bu hesap değiştirebiliyorajanlar da bu hesapla çalışır; Phoenix gizlenmiş bir yolu göremez, dosyayı asıl koruyan işletim sisteminin iznidir",
      ]),
    );
    // It is a warning, not a setting that was loosened.
    expect(screen.getByText("1 madde · 1 uyarı")).toBeTruthy();

    cekirdek.bulgular = [{ check: "policy_file_protected", state: "passed" }];
    await userEvent.click(dugme("Şimdi denetle"));
    await waitFor(() => expect(maddeler()).toEqual(["Politika dosyasını bu hesap değiştiremiyor"]));

    cekirdek.bulgular = [{ check: "policy_file_protected", state: "unchecked" }];
    await userEvent.click(dugme("Şimdi denetle"));
    await waitFor(() =>
      expect(maddeler()).toEqual(["Politika dosyasının işletim sistemi iznine bakılamadı"]),
    );
  });

  it("leads to the reason of a setting that the policy file locks", async () => {
    cekirdek.politika = ORNEK_POLITIKA;
    cekirdek.ayar.shell_mode = "skip_safe_list";
    cekirdek.bulgular = [{ check: "shell_commands", mode: "skip_safe_list", state: "loosened" }];
    await guvenligiAc();
    await userEvent.click(dugme("Şimdi denetle"));

    await userEvent.click(await screen.findByRole("button", { name: /^Ayara git: Kabuk/ }));

    expect(document.activeElement?.textContent).toBe(
      'Politika en yüksek modu "Güvenli komutlara sorma" ile sınırlar.',
    );
  });

  it("says when the record itself is not encrypted", async () => {
    cekirdek.bulgular = [{ check: "store_encrypted", state: "failed" }];
    await guvenligiAc();

    await userEvent.click(dugme("Şimdi denetle"));

    expect(await screen.findByText("Kayıt şifreli değil")).toBeTruthy();
    expect(screen.getByText("1 madde · 1 uyarı")).toBeTruthy();
  });

  it("leads from a loosened setting to its control on the page", async () => {
    cekirdek.ayar.shell_mode = "never_ask";
    cekirdek.ayar.codex.approval = "when_needed";
    cekirdek.bulgular = [
      { check: "shell_commands", mode: "never_ask", state: "loosened" },
      {
        check: "codex",
        access: { approval: "when_needed", write_scope: "project_folder" },
        state: "loosened",
      },
      { check: "saved_rules", on: true, count: 0, state: "loosened" },
    ];
    await guvenligiAc();
    await userEvent.click(dugme("Şimdi denetle"));

    await userEvent.click(await screen.findByRole("button", { name: /^Ayara git: Kabuk/ }));
    expect(document.activeElement?.textContent).toBe("Sorma");
    await userEvent.click(dugme("Ayara git: Codex: gerek görürse sor, proje klasörüne yazsın"));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Gerek görürse sor");
    await userEvent.click(screen.getByRole("button", { name: /^Ayara git: Kayıtlı/ }));
    expect(document.activeElement).toBe(anahtar());
  });

  it("keeps the last audit and its time while the user looks at another page", async () => {
    await guvenligiAc();
    await userEvent.click(dugme("Şimdi denetle"));
    await screen.findByText("Son denetim: bugün 14:20");

    await sayfayaGit("Hakkında");
    await sayfayaGit("Güvenlik ve izinler");

    expect(screen.getByText("Son denetim: bugün 14:20")).toBeTruthy();
    expect(cekirdek.sayisi("audit_security")).toBe(1);
  });

  it("gives the reason when the core cannot audit", async () => {
    cekirdek.reddedilen.set("audit_security", "the event store failed");
    await guvenligiAc();

    await userEvent.click(dugme("Şimdi denetle"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Denetlenemedithe event store failed",
    );
    expect(screen.getByText("Henüz denetlenmedi")).toBeTruthy();
  });
});

describe("Tanılama paketi", () => {
  it("hands the core's text to the shell, which asks where to put it", async () => {
    await guvenligiAc();
    expect(cekirdek.sayisi("diagnostic_package")).toBe(0);

    await userEvent.click(dugme("Paketi oluştur"));

    expect(await screen.findByText("Paket kaydedildi.")).toBeTruthy();
    expect(tanilamaKaydet.mock.calls).toEqual([['{"events": []}']]);
  });

  it("ends without a word when the user cancels the save dialog", async () => {
    tanilamaKaydet.mockResolvedValue(false);
    await guvenligiAc();

    await userEvent.click(dugme("Paketi oluştur"));

    await waitFor(() => expect(tanilamaKaydet).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect((dugme("Paketi oluştur") as HTMLButtonElement).disabled).toBe(false),
    );
    expect(screen.queryByText("Paket kaydedildi.")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gives the shell's reason when the file cannot be written, and no longer says it was saved", async () => {
    await guvenligiAc();
    await userEvent.click(dugme("Paketi oluştur"));
    await screen.findByText("Paket kaydedildi.");
    tanilamaKaydet.mockRejectedValue("Dosya yazılamadı: erişim reddedildi");

    await userEvent.click(dugme("Paketi oluştur"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Paket kaydedilemediDosya yazılamadı: erişim reddedildi",
    );
    expect(screen.queryByText("Paket kaydedildi.")).toBeNull();
  });

  it("is not offered where the shell cannot write files", async () => {
    await guvenligiAc({});

    expect(screen.queryByText("Tanılama paketi")).toBeNull();
    expect(screen.getByText("Güvenlik denetimi")).toBeTruthy();
  });
});
