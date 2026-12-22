import { devirSonucu } from "../durum/devir";
import { type Izin, type Sir, sohbetDurumu } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { Decision } from "../protokol/uretilen/Decision";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { SirDegerleri } from "../sohbet/SirKarti";
import type { OturumOlaylari } from "./odaDurumu";

/** The user's node; session ids are hex, so no agent can have this one. */
export const KULLANICI = "kullanici";

/** On its way, reached the agent, or could not. */
export type DevirHali = "yolda" | "teslim" | "hata";

interface KenarUclari {
  kimden: string;
  kime: string;
  sayi: number;
}

export interface Devir extends KenarUclari {
  tur: "devir";
  /** How the latest of them went. */
  hal: DevirHali;
}

/** Work the user gave an agent, or handoffs from one agent to another. */
export type Kenar = (KenarUclari & { tur: "gorev" }) | Devir;

export interface EkipAyrintisi {
  mesajlar: EkipMesaji[];
  kartlar: (Izin | Sir)[];
}

/** What the control room knows of the team beyond its list of agents. */
export interface EkipVerisi {
  kenarlar: readonly Kenar[];
  ayrinti: (kimlik: string) => EkipAyrintisi;
  /** When each of a session's events happened. */
  olayAnlari: (kimlik: string) => readonly number[];
  izinYanitla?: (izin: Izin, karar: Decision) => Promise<void>;
  sirYanitla?: (sir: Sir, degerler: SirDegerleri) => Promise<void>;
  simdi: () => Date;
  /** Absent in the live room: nothing there starts a session yet. */
  onYeniOturum?: () => void;
}

export interface EkipMesaji {
  kimlik: number;
  /** The name of who wrote it; `null` is the user. */
  kimden: string | null;
  kime: string | null;
  metin: string;
}

/** A place on the canvas, in percent of its width and height. */
export interface Yer {
  x: number;
  y: number;
}

const MESAJ_SAYISI = 3;

export const KULLANICI_YERI: Yer = { x: 13, y: 50 };
// Where the design puts its four agents.
const TASARIM_YERLERI: readonly Yer[] = [
  { x: 40, y: 34 },
  { x: 74, y: 24 },
  { x: 76, y: 62 },
  { x: 44, y: 72 },
];
const TEK_AJAN_YERI: Yer = { x: 50, y: 50 };
const SUTUNLAR = [36, 56, 76];
const UST_BOSLUK = 8;
const YUKSEKLIK = 80;
/** The middle column sits lower, so lines do not run through its neighbours. */
const ORTA_KAYMA = 0.25;

/** Places for so many agents, and how many rows of them the canvas must fit. */
export function dugumYerleri(sayi: number): { yerler: Yer[]; satir: number } {
  if (sayi === 1) {
    return { yerler: [TEK_AJAN_YERI], satir: 1 };
  }
  if (sayi <= TASARIM_YERLERI.length) {
    return { yerler: TASARIM_YERLERI.slice(0, sayi), satir: 2 };
  }
  const satir = Math.ceil(sayi / SUTUNLAR.length);
  const adim = YUKSEKLIK / satir;
  const yerler = Array.from({ length: sayi }, (_, sira) => {
    const sutun = sira % SUTUNLAR.length;
    const kayma = sutun === 1 ? ORTA_KAYMA : 0;
    return {
      x: SUTUNLAR[sutun] ?? 0,
      y: UST_BOSLUK + adim * (Math.floor(sira / SUTUNLAR.length) + 0.5 + kayma),
    };
  });
  return { yerler, satir };
}

function devirHali(aliciKaydi: readonly Event[], kimlik: string): DevirHali {
  const durum = devirSonucu(aliciKaydi, kimlik)?.durum;
  return durum === "teslim" || durum === "hata" ? durum : "yolda";
}

/** The lines between the running agents, the user's first. */
export function ekipKenarlari(calisanlar: readonly string[], olaylar: OturumOlaylari): Kenar[] {
  const gorevler = calisanlar.flatMap((kimlik): Kenar[] => {
    const sayi = (olaylar.get(kimlik) ?? []).filter((olay) => olay.type === "user_message").length;
    return sayi > 0 ? [{ kimden: KULLANICI, kime: kimlik, tur: "gorev", sayi }] : [];
  });
  const devirler = calisanlar.flatMap((kimden) => {
    const alicilar = new Map<string, string[]>();
    for (const olay of olaylar.get(kimden) ?? []) {
      if (olay.type === "handoff_sent" && calisanlar.includes(olay.to_session_id)) {
        alicilar.set(olay.to_session_id, [
          ...(alicilar.get(olay.to_session_id) ?? []),
          olay.handoff_id,
        ]);
      }
    }
    return [...alicilar].map(
      ([kime, kimlikler]): Kenar => ({
        kimden,
        kime,
        tur: "devir",
        sayi: kimlikler.length,
        hal: devirHali(olaylar.get(kime) ?? [], kimlikler.at(-1) ?? ""),
      }),
    );
  });
  return [...gorevler, ...devirler];
}

function tanimAdi(kayit: readonly Event[]): string | null {
  const adlar = kayit.flatMap((olay) => (olay.type === "definition_chosen" ? [olay.name] : []));
  return adlar.at(-1) ?? null;
}

/** The latest messages an agent took part in, oldest first. */
export function sonMesajlar(
  kimlik: string,
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): EkipMesaji[] {
  const kayit = olaylar.get(kimlik) ?? [];
  const adi = (oturum: string, ajan: AjanTuru) =>
    tanimAdi(olaylar.get(oturum) ?? []) ?? AJAN_ADLARI[ajan].ad;
  const kendi = adi(
    kimlik,
    kayit.flatMap((olay) => (olay.type === "session_started" ? [olay.agent] : [])).at(-1) ??
      oturumlar.find((oturum) => oturum.session_id === kimlik)?.agent ??
      "claude",
  );
  const mesajlar = kayit.flatMap((olay): EkipMesaji[] => {
    switch (olay.type) {
      case "user_message":
        return [{ kimlik: olay.seq, kimden: null, kime: kendi, metin: olay.text }];
      case "assistant_text":
        return [{ kimlik: olay.seq, kimden: kendi, kime: null, metin: olay.text }];
      case "handoff_received":
        return [
          {
            kimlik: olay.seq,
            kimden: adi(olay.from_session_id, olay.from_agent),
            kime: kendi,
            metin: olay.note,
          },
        ];
      case "handoff_sent": {
        // The words are in the receiver's record.
        const alinan = (olaylar.get(olay.to_session_id) ?? []).find(
          (aday) => aday.type === "handoff_received" && aday.handoff_id === olay.handoff_id,
        );
        return alinan?.type === "handoff_received"
          ? [
              {
                kimlik: olay.seq,
                kimden: kendi,
                kime: adi(olay.to_session_id, olay.to_agent),
                metin: alinan.note,
              },
            ]
          : [];
      }
      default:
        return [];
    }
  });
  return mesajlar.slice(-MESAJ_SAYISI);
}

/** The cards of a session that still wait for the user, oldest first. */
export function bekleyenKartlar(olaylar: readonly Event[], ajan: AjanTuru): (Izin | Sir)[] {
  const durum = sohbetDurumu(olaylar, ajan);
  if (durum.bitti) {
    return [];
  }
  return durum.ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter(
      (parca): parca is Izin | Sir =>
        (parca.tur === "izin" && parca.karar === null) ||
        (parca.tur === "sir" && parca.verildi === null),
    );
}
