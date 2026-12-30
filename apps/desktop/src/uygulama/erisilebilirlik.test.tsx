import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ORNEK_TARAYICI } from "../ajanTarayicisi/ornekTarayici";
import { Ayarlar } from "../ayarlar/Ayarlar";
import { LISTE, METIN } from "../beceriler/ornekVeri";
import { ORNEK_KASA } from "../girisKasasi/ornekKasa";
import { ORNEK_KAPSAYICI } from "../kapsayici/ornekKapsayici";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { ONIZLEME, LISTE as YEDEKLER } from "../yedek/ornekVeri";
import { TASARIM_EKRANLARI } from "./adres";
import { TasarimKipi } from "./TasarimKipi";

// Every class the design uses for something a user presses.
const BASILAN = [
  ".ibtn",
  ".btn2",
  ".nitem",
  ".proj",
  ".srow",
  ".opt",
  ".thead",
  ".ttl",
  ".model",
  ".send",
  ".lnk",
  ".snav",
  ".back",
  ".tg",
  ".tcard",
  ".select",
  ".pencere-dugme",
].join(",");

function erisilebilirAd(oge: Element): string {
  const etiket = oge instanceof HTMLInputElement ? oge.labels?.[0]?.textContent : oge.textContent;
  return (oge.getAttribute("aria-label") ?? etiket ?? "").trim();
}

function radyoGrubu(oge: Element): string | null {
  return oge instanceof HTMLInputElement && oge.type === "radio" ? oge.name : null;
}

/** Whether a narrow window's stylesheet leaves it out; its way in is then elsewhere. */
function cizilmiyor(oge: Element): boolean {
  const { display, visibility } = getComputedStyle(oge);
  const ust = oge.parentElement;
  return display === "none" || visibility === "hidden" || (ust !== null && cizilmiyor(ust));
}

async function tablaUlasilmayanlar(kok: HTMLElement): Promise<Element[]> {
  const duraklar = () => [
    ...kok.querySelectorAll("button:enabled, textarea:enabled, input:enabled"),
  ];
  const hedefler = duraklar();
  // An open menu or dialog already holds the focus.
  const ulasilan = new Set<Element>(document.activeElement ? [document.activeElement] : []);
  let durakSayisi = hedefler.length;
  for (let adim = 0; adim < durakSayisi + 1; adim += 1) {
    await userEvent.tab();
    // A panel may fill in on the way, and a menu close.
    durakSayisi = Math.max(durakSayisi, duraklar().length);
    if (document.activeElement) {
      ulasilan.add(document.activeElement);
    }
  }
  // Radio buttons of one name are a single stop; the arrow keys move between them.
  const ulasilanGruplar = new Set([...ulasilan].map(radyoGrubu));
  const tutanPencere = kok.querySelector("[role=dialog][data-odak=icinde]");
  return hedefler.filter((hedef) => {
    // What lies behind an open dialog is out of reach on purpose.
    if (
      hedef.closest("[inert]") ||
      cizilmiyor(hedef) ||
      (tutanPencere && !tutanPencere.contains(hedef))
    ) {
      return false;
    }
    // The rows of a tree are a single stop too.
    const agac = hedef.closest('[role="tree"]');
    if (agac && [...ulasilan].some((oge) => agac.contains(oge))) {
      return false;
    }
    const grup = radyoGrubu(hedef);
    return !ulasilan.has(hedef) && (grup === null || !ulasilanGruplar.has(grup));
  });
}

/** The control room, a room not opened yet and the vault are there to look at; they have few buttons. The island has only its own, and a tab that was not let in has none. */
function enAzBasilan(ekran: string): number {
  if (ekran.startsWith("ada-") || ekran === "sekme-disarida") {
    return 0;
  }
  // The introduction has its ways on, back and out.
  if (ekran === "rehber") {
    return 3;
  }
  return /^(kontrol-odasi|oda-harita|oda-kuyruk|oda-ekip-odasi-kapali|vault)/.test(ekran) ? 2 : 11;
}

describe.each(TASARIM_EKRANLARI)("the %s screen", (ekran) => {
  it("makes everything pressable a real button", () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);

    const basilanlar = [...container.querySelectorAll(BASILAN)];
    expect(basilanlar.length).toBeGreaterThanOrEqual(enAzBasilan(ekran));
    expect(basilanlar.filter((oge) => oge.tagName !== "BUTTON")).toEqual([]);
  });

  it("names every button, icon buttons included", () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);

    const adsizlar = [...container.querySelectorAll("button")].filter(
      (dugme) => erisilebilirAd(dugme) === "",
    );
    expect(adsizlar).toEqual([]);
  });

  it("reaches every button, field and the message box with the Tab key", async () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);

    expect(await tablaUlasilmayanlar(container)).toEqual([]);
  });
});

describe("the live settings", () => {
  const cekirdek = {
    istek: async (istek: Request): Promise<ResponseBody> => {
      switch (istek.method) {
        case "get_permission_settings":
          return {
            type: "permission_settings",
            settings: {
              shell_mode: "never_ask",
              file_mode: "free_in_project",
              rules: [{ pattern: "git push *", decision: "ask" }],
              codex: { approval: "when_needed", write_scope: "everywhere" },
              codex_warning_hidden: true,
              saved_rules_on: true,
              secret_files_unasked: false,
              spoken_harm_unasked: false,
              spoken_search_unasked: false,
              opened: [],
              computer: "off",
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
        case "container":
          return { type: "container", reply: { kind: "state", state: ORNEK_KAPSAYICI } };
        case "local_api":
          return {
            type: "local_api",
            reply: { kind: "state", state: { on: false, address: null, keys: [] } },
          };
        case "list_saved_rules":
          return {
            type: "saved_rules",
            rules: ["pytest *", "git *"].map((pattern) => ({
              id: pattern,
              project: "C:/kod/ornek",
              tool: "Bash",
              pattern,
              expires_at_ms: Date.now() + 3_600_000,
            })),
          };
        case "get_vault_settings":
          return {
            type: "vault_settings",
            settings: {
              on: true,
              folder: null,
              structure: "user",
              agents_read: true,
              shell_agents_read: false,
              agents_write: false,
              keeps_secrets: false,
            },
            folder: "C:/kod/vault",
          };
        case "list_library":
          return { type: "library", listing: LISTE };
        case "open_library_file":
          return {
            type: "library_file",
            opening: { outcome: "opened", text: METIN, version: "1", read_only: false },
          };
        case "list_backups":
          return {
            type: "backups",
            listing: { ...YEDEKLER, backups: YEDEKLER.backups.slice(0, 1) },
          };
        case "preview_backup":
          return {
            type: "backup_preview",
            opening: { outcome: "ready", preview: ONIZLEME },
          };
        case "get_agent_limits":
          return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
        default:
          return { type: "accepted" };
      }
    },
  };

  function ac() {
    return render(
      <Ayarlar
        cekirdek={cekirdek}
        kabuk={{
          acilistaBaslat: async () => true,
          acilistaBaslatAyarla: async () => {},
          tanilamaKaydet: async () => true,
        }}
        ajanRaporlari={[{ agent: "claude", state: { status: "ready" }, version: null }]}
        kotalar={new Map()}
        onYenidenTara={() => {}}
        onGiris={() => {}}
        onSayfaAc={() => {}}
        tema="phoenix"
        onTema={() => {}}
        onKapat={() => {}}
      />,
    );
  }

  const sayfalar: [string, string | null][] = [
    ["Genel", null],
    ["Komutlar ve beceriler", null],
    ["Komutlar ve beceriler", "^temiz-kod"],
    ["Hesaplar ve modeller", null],
    ["Vault", null],
    ["Görünüm", null],
    ["Güvenlik ve izinler", null],
    ["Güvenlik ve izinler", "Komut kuralları"],
    ["Yedek ve anlık görüntü", null],
    ["Yedek ve anlık görüntü", "^Geri yükle: "],
    ["Yedek ve anlık görüntü", "Anahtarı dışa aktar"],
    ["Hakkında", null],
  ];

  it.each(sayfalar)("names and reaches every control on %s %s", async (sayfa, alt) => {
    const { container } = ac();
    await userEvent.click(screen.getByRole("button", { name: sayfa }));
    if (alt) {
      await userEvent.click(await screen.findByRole("button", { name: new RegExp(alt) }));
    }
    if (alt === "Komut kuralları") {
      await userEvent.click(screen.getByRole("button", { name: "Kural ekle" }));
      await userEvent.click(screen.getByRole("button", { name: "git push * için seçenekler" }));
    }
    await waitFor(() =>
      expect(container.querySelector(".sbody")?.children.length).toBeGreaterThan(0),
    );

    const basilanlar = [...container.querySelectorAll(BASILAN)];
    expect(basilanlar.filter((oge) => oge.tagName !== "BUTTON")).toEqual([]);
    const adsizlar = [...container.querySelectorAll("button, input")].filter(
      (oge) => erisilebilirAd(oge) === "" && !oge.getAttribute("aria-labelledby"),
    );
    expect(adsizlar).toEqual([]);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(await tablaUlasilmayanlar(container)).toEqual([]);
  });
});
