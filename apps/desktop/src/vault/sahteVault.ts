import { IstekHatasi } from "../protokol/istemci";
import type { ErrorCode } from "../protokol/uretilen/ErrorCode";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { VaultCarry } from "../protokol/uretilen/VaultCarry";
import type { VaultNote } from "../protokol/uretilen/VaultNote";
import type { VaultSettings } from "../protokol/uretilen/VaultSettings";
import type { VaultVersion } from "../protokol/uretilen/VaultVersion";
import type { VaultWrite } from "../protokol/uretilen/VaultWrite";

/** A new installation's settings, except that the vault is on. */
export const ACIK_AYAR: VaultSettings = {
  on: true,
  folder: null,
  structure: "user",
  agents_read: false,
  shell_agents_read: false,
  agents_write: false,
  keeps_secrets: false,
};

export const BOS_AKTARIM: VaultCarry = {
  folders: 0,
  notes: 0,
  attachments: 0,
  bytes: 0,
  beside: 0,
  same: 0,
  with_secret: { count: 0, names: [] },
  left_out: { count: 0, names: [] },
};

interface Dosya {
  metin: string;
  surum: number;
}

/** A core with a vault in memory, for the tests; it records what it is asked. */
export class SahteVault {
  readonly istekler: Request[] = [];
  readonly dosyalar = new Map<string, Dosya>();
  readonly cop: VaultVersion[] = [];
  readonly #copMetinleri = new Map<string, string>();
  ayar: VaultSettings = ACIK_AYAR;
  /** Every request is refused with it. */
  hata: ErrorCode | null = null;
  /** What the next write answers instead of writing. */
  yazim: VaultWrite | null = null;
  /** What each read note has besides its text. */
  ekler: Partial<VaultNote> = {};
  disarida = 0;
  /** Folders that hold something besides notes. */
  readonly dolular = new Set<string>();
  /** The folders Obsidian knows. */
  obsidian: string[] = [];
  /** What copying to or from a folder does; nothing new comes from one that is not here. */
  readonly aktarimlar = new Map<string, Partial<VaultCarry>>();

  constructor(dosyalar: Record<string, string> = {}) {
    for (const [yol, metin] of Object.entries(dosyalar)) {
      this.disaridanYaz(yol, metin);
    }
  }

  /** Another program writes the file. */
  disaridanYaz(yol: string, metin: string): void {
    this.dosyalar.set(yol, { metin, surum: (this.dosyalar.get(yol)?.surum ?? 0) + 1 });
  }

  gonderilen<Y extends Request["method"]>(yontem: Y): Extract<Request, { method: Y }>[] {
    return this.istekler.filter(
      (istek): istek is Extract<Request, { method: Y }> => istek.method === yontem,
    );
  }

  #baglar(metin: string): string[] {
    return [...metin.matchAll(/\[\[([^\]|]+)/g)].map((eslesme) => eslesme[1] ?? "");
  }

  #yolu(ad: string): string | null {
    return [...this.dosyalar.keys()].find((yol) => yol.endsWith(`${ad}.md`)) ?? null;
  }

  #coptur(path: string): string {
    const id = `c${this.cop.length + 1}`;
    this.cop.unshift({ id, path, at_ms: Date.now(), reason: "removed" });
    this.#copMetinleri.set(id, this.dosyalar.get(path)?.metin ?? "");
    this.dosyalar.delete(path);
    return id;
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (this.hata && istek.method !== "get_vault_settings") {
      throw new IstekHatasi({ code: this.hata, message: "refused by the core", agent_state: null });
    }
    switch (istek.method) {
      case "get_vault_settings":
        return {
          type: "vault_settings",
          settings: this.ayar,
          folder: this.ayar.folder ?? "C:/ev/Phoenix/vault",
        };
      case "set_vault_settings":
        this.ayar = istek.params.settings;
        return { type: "accepted" };
      case "list_vault_notes":
        return {
          type: "vault_notes",
          listing: {
            notes: [...this.dosyalar].map(([path, { metin, surum }]) => ({
              path,
              modified_at_ms: surum,
              links: this.#baglar(metin).flatMap((ad) => this.#yolu(ad) ?? []),
            })),
            folders: [],
            left_out: this.disarida,
          },
        };
      case "read_vault_note": {
        const { path } = istek.params;
        const dosya = this.dosyalar.get(path);
        return {
          type: "vault_note",
          note: dosya
            ? {
                path,
                text: dosya.metin,
                version: `${dosya.surum}`,
                modified_at_ms: Date.UTC(2026, 11, 17, 10),
                tags: [],
                author: null,
                links: this.#baglar(dosya.metin).map((target) => ({
                  target,
                  path: this.#yolu(target),
                })),
                linked_from: [...this.dosyalar]
                  .filter(([, { metin }]) =>
                    this.#baglar(metin).some((ad) => this.#yolu(ad) === path),
                  )
                  .map(([yol]) => yol),
                secret_line: null,
                ...this.ekler,
              }
            : null,
        };
      }
      case "search_vault_notes": {
        const { query } = istek.params;
        return {
          type: "vault_hits",
          hits: [...this.dosyalar]
            .filter(([, { metin }]) => metin.includes(query))
            .map(([path]) => ({ path, snippet: [{ text: query, hit: true }] })),
        };
      }
      case "write_vault_note": {
        const { path, text } = istek.params;
        if (this.yazim) {
          const write = this.yazim;
          this.yazim = null;
          if (write.outcome === "kept_both") {
            this.disaridanYaz(write.path, text);
          }
          return { type: "vault_write", write };
        }
        this.disaridanYaz(path, text);
        const version = `${this.dosyalar.get(path)?.surum}`;
        return { type: "vault_write", write: { outcome: "saved", path, version } };
      }
      case "remove_vault_note": {
        const { path, version } = istek.params;
        const dosya = this.dosyalar.get(path);
        if (!dosya) {
          return { type: "vault_removal", removal: { outcome: "missing" } };
        }
        if (`${dosya.surum}` !== version) {
          return { type: "vault_removal", removal: { outcome: "changed" } };
        }
        return { type: "vault_removal", removal: { outcome: "removed", id: this.#coptur(path) } };
      }
      case "remove_vault_folder": {
        const { path } = istek.params;
        const ids = [...this.dosyalar.keys()]
          .filter((yol) => yol.startsWith(`${path}/`))
          .map((yol) => this.#coptur(yol));
        return { type: "vault_folder_removal", removal: { ids, stays: this.dolular.has(path) } };
      }
      case "list_vault_versions":
        return { type: "vault_versions", versions: [...this.cop] };
      case "restore_vault_version": {
        const surum = this.cop.find(({ id }) => id === istek.params.id);
        if (surum) {
          this.disaridanYaz(surum.path, this.#copMetinleri.get(surum.id) ?? "");
        }
        return { type: "vault_restore", path: surum?.path ?? null };
      }
      case "delete_vault_versions": {
        const { ids } = istek.params;
        this.cop.splice(0, this.cop.length, ...this.cop.filter(({ id }) => !ids.includes(id)));
        return { type: "accepted" };
      }
      case "list_obsidian_vaults":
        return { type: "obsidian_vaults", folders: this.obsidian };
      case "look_over_vault_carry":
      case "carry_vault":
        return {
          type: "vault_carry",
          carry: { ...BOS_AKTARIM, ...this.aktarimlar.get(istek.params.folder) },
        };
      default:
        return { type: "accepted" };
    }
  };
}
