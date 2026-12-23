/*
 * The design's sample data for the task board (v5b.py `pano`), shown only in
 * the design-data mode. Sample content stays in Turkish.
 */

import type { AjanTuru } from "../../ortak/ajanlar";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardLane } from "../../protokol/uretilen/BoardLane";
import type { BoardReply } from "../../protokol/uretilen/BoardReply";
import type { BoardRequest } from "../../protokol/uretilen/BoardRequest";
import type { BaslatilabilirAjanlar } from "./BaslatPaneli";
import type { KartHali, KartOturumu } from "./panoDurumu";

export const PANO_PROJESI = "Odyssey";
export const PANO_KLASORU = "C:/kod/odyssey";
export const SECILI_KART = "arama";
export const SILINEN_KART = "changelog";

interface OrnekKart {
  kart: BoardCard;
  oturum: KartOturumu | null;
}

function ornek(
  id: string,
  lane: BoardLane,
  title: string,
  label: string,
  branch: string | null = null,
  calisan: [ajan: AjanTuru, ad: string, hal: KartHali] | null = null,
): OrnekKart {
  const [ajan, ad, hal] = calisan ?? [];
  return {
    kart: {
      id,
      lane,
      title,
      details:
        id === SECILI_KART
          ? 'Ders listesinin üstüne başlığa göre süzen bir arama kutusu ekle. Sonuç yoksa "Ders bulunamadı" yazsın.'
          : "",
      label,
      session_id: ajan ? id : null,
      worker: ad ?? null,
      branch,
    },
    oturum: ajan && ad && hal ? { kimlik: id, ajan, ad, hal } : null,
  };
}

const ORNEKLER: readonly OrnekKart[] = [
  ornek(SECILI_KART, "todo", "Ders listesinde arama kutusu", "arayüz"),
  ornek("sql", "todo", "SQL dersleri için örnek veri", "veri"),
  ornek("readme", "todo", "README kurulum bölümü", "belge"),
  ornek(
    "konum",
    "running",
    "Geri tuşu derse dönerken konumu kaybediyor",
    "hata",
    "fix/derse-don-konumu",
    ["codex", "Uygulayıcı", "izin"],
  ),
  ornek(SILINEN_KART, "running", "CHANGELOG 2.1.1 taslağı", "belge", "docs/changelog-2-1-1", [
    "claude",
    "Belgeci",
    "calisiyor",
  ]),
  // The design writes "İnceleniyor" here; a card shows what its session does, and this one waits.
  ornek("kagit", "review", "Kopya kâğıdım paneli", "arayüz", "feat/kopya-kagidi", [
    "claude",
    "İnceleyici",
    "sirada",
  ]),
  ornek("surum", "done", "2.1.0 sürüm notu ve etiket", "belge", null, [
    "codex",
    "Uygulayıcı",
    "durmus",
  ]),
  ornek("soru", "done", "Soru kalitesi denetimi", "veri", null, ["gemini", "Belgeci", "durmus"]),
];

export const PANO_KARTLARI: readonly BoardCard[] = ORNEKLER.map(({ kart }) => kart);

export function ornekOturum(kart: BoardCard): KartOturumu | null {
  return ORNEKLER.find((aday) => aday.kart.id === kart.id)?.oturum ?? null;
}

const HEPSI = { read_files: true, write_files: true, run_commands: true, use_web: true };

export const PANO_AJANLARI: BaslatilabilirAjanlar = {
  raporlar: [
    { agent: "codex", state: { status: "ready" }, version: null },
    { agent: "claude", state: { status: "ready" }, version: null },
  ],
  tanimlar: ["Uygulayıcı", "Planlayıcı", "Belgeci"].map((name) => ({
    id: name,
    name,
    role: "",
    permissions: HEPSI,
    role_id: null,
  })),
};

/** Answers the panel's question like the core would, and changes nothing. */
export async function ornekCevap(istek: BoardRequest): Promise<BoardReply> {
  if (istek.kind !== "prepare_start") {
    return { kind: "cards", cards: [...PANO_KARTLARI] };
  }
  return {
    kind: "start_plan",
    plan: {
      branch: istek.branch ?? "feat/ders-listesi-arama",
      base: "main",
      folder: "…/odyssey/.wt/ders-listesi-arama",
      problem: null,
      access: { commands: "asked", files: "worktree_unasked", allow_rules: false },
    },
  };
}
