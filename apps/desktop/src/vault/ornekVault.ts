import type { Istemci } from "../protokol/istemci";
import type { VaultCarry } from "../protokol/uretilen/VaultCarry";
import type { VaultNote } from "../protokol/uretilen/VaultNote";
import type { VaultNoteEntry } from "../protokol/uretilen/VaultNoteEntry";
import type { VaultSettings } from "../protokol/uretilen/VaultSettings";
import type { VaultVersion } from "../protokol/uretilen/VaultVersion";
import { sahteRastgele } from "./harita/yerlesim";

// The design's sample vault (v3b.py `vault`, v6d-canli.html); no core stands behind it.

export const SIMDI = new Date(2026, 11, 22, 14, 5);
const GUN_MS = 86_400_000;
const gunOnce = (gun: number) => SIMDI.getTime() - gun * GUN_MS;

export const KLASORLER = [
  "Phoenix",
  "Phoenix/kararlar",
  "Phoenix/ajanlar",
  "Phoenix/günlük",
  "Odyssey",
  "Odyssey/sorunlar",
  "Gelen kutusu",
];

export const ACIK_NOT = "Phoenix/kararlar/ADR-001 Rust çekirdek.md";
const TAURI = "Phoenix/kararlar/ADR-002 Tauri arayüz.md";
const PLANLAYICI = "Phoenix/ajanlar/Planlayıcı.md";
const UYGULAYICI = "Phoenix/ajanlar/Uygulayıcı.md";
const GUNLUK = "Phoenix/günlük/2026-12-17.md";

export const YOLLAR = [ACIK_NOT, TAURI, PLANLAYICI, UYGULAYICI, GUNLUK, "Odyssey/ilerleme.md"];

export const NOT: VaultNote = {
  path: ACIK_NOT,
  text: `# ADR-001: Çekirdek Rust ile yazılır

## Bağlam

Phoenix aynı anda birçok ajan sürecini yönetir, olaylarını saklar ve telefona aktarır. Çekirdeğin hafif ve kararlı olması gerekir.

## Karar

Çekirdek (\`phoenixd\`) Rust ile yazılır. Arayüz Tauri penceresinde çalışır; bkz. [[ADR-002 Tauri arayüz]].

## Sonuçlar

- Ajan adaptörleri ayrı crate olur: [[Uygulayıcı]], [[Planlayıcı]].
- Animasyonlar arayüz katmanında kalır.
`,
  version: "ornek",
  modified_at_ms: new Date(2026, 11, 17, 10, 0).getTime(),
  tags: ["karar", "mimari"],
  author: null,
  links: [
    { target: "ADR-002 Tauri arayüz", path: TAURI },
    { target: "Uygulayıcı", path: UYGULAYICI },
    { target: "Planlayıcı", path: PLANLAYICI },
  ],
  linked_from: [TAURI, GUNLUK, UYGULAYICI],
  secret_line: null,
};

/** The design's page, with what it draws switched on. */
export const KLASOR = "~/Phoenix/vault";
export const AYAR: VaultSettings = {
  on: true,
  folder: null,
  structure: "agents_propose",
  agents_read: true,
  shell_agents_read: false,
  agents_write: true,
  keeps_secrets: false,
};

export const SURUMLER: VaultVersion[] = [
  { id: "3", path: "Gelen kutusu/fikir.md", at_ms: gunOnce(0) - 3_600_000, reason: "removed" },
  { id: "2", path: ACIK_NOT, at_ms: gunOnce(1), reason: "overwritten" },
  { id: "1", path: "Odyssey/ilerleme.md", at_ms: gunOnce(12), reason: "overwritten" },
];

/** The map's groups: how many of its hundred notes each has, and after how many days they cool. */
const KUMELER = [
  { klasor: "Günlük", pay: 16, omur: 0 },
  { klasor: "Kararlar", pay: 9, omur: 90 },
  { klasor: "Sorunlar", pay: 13, omur: 60 },
  { klasor: "Odyssey", pay: 12, omur: 75 },
  { klasor: "Bilgi", pay: 14, omur: 110 },
  { klasor: "Ajanlar", pay: 6, omur: 50 },
  { klasor: "Gelen kutusu", pay: 8, omur: 14 },
  { klasor: "Kurallar", pay: 6, omur: 120 },
  { klasor: "Deneyler", pay: 9, omur: 45 },
];

const KONULAR = [
  "olay günlüğü",
  "izin modeli",
  "telefon eşleşmesi",
  "worktree düzeni",
  "kota okuma",
  "onay kartı",
  "tema renkleri",
  "arama dizini",
  "sır saklama",
  "ses girişi",
  "ada penceresi",
  "devir akışı",
];

const tarih = (gun: number) => new Date(gunOnce(gun)).toISOString().slice(0, 10);

/** As many notes as asked for, in the design's groups; the same every time. */
export function ornekHarita(sayi: number): VaultNoteEntry[] {
  const rastgele = sahteRastgele(20_261_222 + sayi);
  const toplam = KUMELER.reduce((ara, { pay }) => ara + pay, 0);
  const gruplar = KUMELER.map(({ klasor, pay, omur }) => {
    const adet = Math.max(3, Math.round((sayi * pay) / toplam));
    return Array.from({ length: adet }, (_, sira) => {
      const konu = KONULAR[sira % KONULAR.length] ?? "";
      const no = Math.floor(sira / KONULAR.length) + 1;
      const gun = omur === 0 ? sira : Math.floor(-Math.log(1 - rastgele() * 0.98) * omur);
      const ad = omur === 0 ? tarih(sira) : no > 1 ? `${konu} ${no}` : konu;
      return { path: `${klasor}/${ad}.md`, modified_at_ms: gunOnce(gun), links: [] as string[] };
    });
  });
  const hepsi = gruplar.flat();
  for (const grup of gruplar) {
    grup.forEach((not, sira) => {
      // Most links stay in the group, and most of them lead to its first notes.
      for (let bag = 0; bag < 1 + Math.floor(rastgele() * 2); bag++) {
        const oteki = grup[Math.floor(rastgele() ** 2.2 * grup.length)];
        if (oteki && oteki !== not) {
          not.links.push(oteki.path);
        }
      }
      if (sira % 3 === 0) {
        const uzak = hepsi[Math.floor(rastgele() ** 1.6 * hepsi.length)];
        if (uzak && uzak !== not) {
          not.links.push(uzak.path);
        }
      }
    });
  }
  return hepsi;
}

const AKTARILACAK: VaultCarry = {
  folders: 14,
  notes: 1284,
  attachments: 96,
  bytes: 48_200_000,
  beside: 2,
  same: 31,
  with_secret: { count: 1, names: ["projeler/odyssey/sunucu-notlari.md"] },
  left_out: { count: 1, names: ["ekler/paylaşılan"] },
};

/** Answers the window that carries notes; the design does not have it. */
export const AKTARIM: Pick<Istemci, "istek"> = {
  istek: async (istek) =>
    istek.method === "list_obsidian_vaults"
      ? { type: "obsidian_vaults", folders: ["C:\\Kullanıcı\\Belgeler\\Notlarım", "D:\\Okul"] }
      : { type: "vault_carry", carry: AKTARILACAK },
};
