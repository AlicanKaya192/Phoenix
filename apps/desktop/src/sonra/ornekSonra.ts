import type { Oge } from "../durum/sohbet";
import type { LaterMessage } from "../protokol/uretilen/LaterMessage";
import type { QuotaWait } from "../protokol/uretilen/QuotaWait";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";

// The design's sample (v5a.py `saatli_mesaj`, `kota_bekletme`), in the time of whoever looks.

const an = (gun: number, saat: number, dakika = 0) =>
  new Date(2026, 11, gun, saat, dakika).getTime();

export const ORNEK_SIMDI = new Date(an(18, 14, 20));
export const ORNEK_ZAMAN = an(19, 9);

export const ORNEK_SONRAKILER: LaterMessage[] = [
  {
    id: "m-1",
    session_id: "s-1",
    text: "Testler geçtiyse farkı İnceleyici'ye gönder",
    at_ms: an(18, 18),
    held: null,
  },
  {
    id: "m-2",
    session_id: "s-1",
    text: "Gece testlerinin özetini çıkar",
    at_ms: an(19, 8, 30),
    held: null,
  },
];

export const ORNEK_KOTA: QuotaWait = { since_ms: an(18, 14, 2), resets_at_ms: an(18, 17) };

export const ORNEK_BEKLEYEN: RoutineRun = {
  id: "baglanti-1",
  routine_id: "baglanti",
  name: "Ders bağlantıları",
  at_ms: an(18, 14),
  outcome: "waits_for_quota",
  spent_micro_usd: 210_000,
  spending_limit_micro_usd: 2_000_000,
  branch: "rutin/ders-baglantilari",
  session_id: "s-5",
  question: null,
  said: null,
  quota: ORNEK_KOTA,
};

export const SAATLI_SOHBET: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin:
      "Codex düzeltmeyi bitirdi. Testleri akşam bir daha çalıştıralım, sonucu sabah görmek istiyorum.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · planlıyor",
    parcalar: [
      {
        tur: "metin",
        metin:
          "Tamam. Mesajları zamanlarsan gönderilmeden önce yazı kutusunun üstünde bekler; istediğin an iptal edebilirsin.",
      },
    ],
  },
];

export const BEKLEYEN_SOHBET: Oge[] = [
  {
    tur: "ajan",
    kimlik: 1,
    ajan: "claude",
    alt: "Opus 5.5",
    parcalar: [
      {
        tur: "metin",
        metin: "214 bağlantının 138'ini denedim; şimdilik ikisi kırık.",
      },
    ],
  },
];
