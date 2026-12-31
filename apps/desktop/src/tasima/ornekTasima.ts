import type { GelenDevir } from "../durum/sohbet";
import type { MovedMessage } from "../protokol/uretilen/MovedMessage";

/** The messages of the design (v4c.py `sohbet_tasi`). */
const MESAJLAR: MovedMessage[] = [
  {
    from: { kind: "user" },
    text: "Menüden açılan ekranlardan derse dönünce oynatıcı başa sarıyor. Codex düzeltsin, Claude incelesin.",
  },
  {
    from: { kind: "agent", agent: "claude" },
    text: "Sorun DersOynatici.geri_yukle() içinde: konum yalnızca adım numarası olarak saklanıyor.",
  },
  {
    from: { kind: "agent", agent: "codex" },
    text: "Bitti: +9 −2 ve yeni test. pytest için kullanıcı onayı bekliyorum.",
  },
];

/** The session the chat went to, as its first item. */
export const ORNEK_TASINAN: GelenDevir = {
  tur: "gelenDevir",
  kimlik: 1,
  devirKimligi: "tasindi",
  kimden: "claude",
  kime: "codex",
  gonderen: "geri-tusu",
  not: "",
  cevap: null,
  anMs: new Date(2026, 11, 22, 14, 52).getTime(),
  tasinan: {
    mesajlar: [
      ...MESAJLAR,
      { from: { kind: "tools", agent: "claude" }, text: "- Read app/ders/oynatici.py" },
    ],
    disaridaKalan: 14,
  },
};
