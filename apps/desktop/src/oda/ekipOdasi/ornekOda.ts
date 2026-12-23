import type { RoomMember } from "../../protokol/uretilen/RoomMember";
import type { RoomMessage } from "../../protokol/uretilen/RoomMessage";
import type { RoomView } from "../../protokol/uretilen/RoomView";

// The team and the messages of the design's frames (v5e.py `ekip_odasi`).

const saat = (saatSayisi: number, dakika: number, saniye = 0) =>
  new Date(2026, 11, 22, saatSayisi, dakika, saniye).getTime();

/** "Now" on the sample screens. */
export const ODA_ANI = new Date(2026, 11, 22, 14, 55);

export const PLANLAYICI: RoomMember = { session_id: "s-1", agent: "claude", name: "Planlayıcı" };
export const UYGULAYICI: RoomMember = { session_id: "s-2", agent: "codex", name: "Uygulayıcı" };
export const INCELEYICI: RoomMember = { session_id: "s-3", agent: "claude", name: "İnceleyici" };
export const BELGECI: RoomMember = { session_id: "s-4", agent: "gemini", name: "Belgeci" };

const MESAJLAR: RoomMessage[] = [
  {
    seq: 1,
    at_ms: saat(14, 50, 12),
    from: { kind: "user" },
    to: { kind: "everyone" },
    text: "Geri tuşu düzeltmesini bitirin. Planlayıcı yönetsin, ben sonunda bakarım.",
    no_reply: false,
    step: null,
    fate: "delivered",
  },
  {
    seq: 2,
    at_ms: saat(14, 52, 7),
    from: { kind: "agent", member: PLANLAYICI },
    to: { kind: "agent", member: UYGULAYICI },
    text: "Konumu (adım, satır, kaydırma) birlikte sakla; tests/test_geri_tusu.py ekle.",
    no_reply: false,
    step: 1,
    fate: "delivered",
  },
  {
    seq: 3,
    at_ms: saat(14, 53, 41),
    from: { kind: "agent", member: UYGULAYICI },
    to: { kind: "everyone" },
    text: "Bitti: +9 −2 ve yeni test. pytest için kullanıcı onayı bekliyorum.",
    no_reply: true,
    step: null,
    fate: "shown",
  },
  {
    seq: 4,
    at_ms: saat(14, 53, 44),
    from: { kind: "agent", member: PLANLAYICI },
    to: { kind: "agent", member: INCELEYICI },
    text: "Test geçince farkı incele. kaydirma None gelebilir, kontrol et.",
    no_reply: false,
    step: 2,
    fate: "on_its_way",
  },
  {
    seq: 5,
    at_ms: saat(14, 54, 2),
    from: { kind: "agent", member: BELGECI },
    to: { kind: "everyone" },
    text: "CHANGELOG taslağına düzeltmenin tek cümlelik özetini ekledim.",
    no_reply: true,
    step: null,
    fate: "shown",
  },
];

/** The room with a leader, as the design's first frame has it. */
export const LIDERLI_ODA: RoomView = {
  open: true,
  leader: PLANLAYICI.session_id,
  chain: 2,
  longest_chain: 8,
  members: [PLANLAYICI, UYGULAYICI, INCELEYICI, BELGECI],
  messages: MESAJLAR,
  notes: [
    {
      id: "n-3",
      at_ms: saat(14, 54),
      by: { kind: "agent", member: INCELEYICI },
      text: "kaydirma None gelebilir; son bilinen değer kullanılacak.",
    },
    {
      id: "n-1",
      at_ms: saat(14, 52),
      by: { kind: "agent", member: PLANLAYICI },
      text: "Konum (adım, satır, kaydırma) birlikte saklanır.",
    },
    { id: "n-2", at_ms: saat(14, 50), by: { kind: "user" }, text: "Test komutu: pytest -q" },
  ],
  waits: [
    {
      member: INCELEYICI,
      until: { kind: "agent", member: UYGULAYICI, or_needs_user: false },
    },
    { member: BELGECI, until: { kind: "files", path: "app/ders" } },
  ],
};

export const LIDERSIZ_ODA: RoomView = { ...LIDERLI_ODA, leader: null };

export const KAPALI_ODA: RoomView = {
  open: false,
  leader: null,
  chain: 0,
  longest_chain: 8,
  members: [],
  messages: [],
  notes: [],
  waits: [],
};
