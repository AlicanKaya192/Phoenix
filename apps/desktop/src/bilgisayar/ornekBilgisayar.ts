import type { AjanBlogu, Izin, Oge } from "../durum/sohbet";
import type { AjanTuru } from "../ortak/ajanlar";
import { BILGISAYAR_ARACI } from "./adim";

const izin = (
  kimlik: string,
  girdi: Izin["girdi"],
  risk: Izin["risk"],
  karar: Izin["karar"] = null,
): Izin => ({
  tur: "izin",
  istekKimligi: kimlik,
  parmakIzi: "ornek",
  arac: BILGISAYAR_ARACI,
  girdi,
  risk,
  oturumKapsami: null,
  projeKapsami: null,
  karar,
  kaynak: karar && "desktop",
  telefonaGitti: false,
});

const PROGRAM = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const arac = (kimlik: string, action: string): AjanBlogu["parcalar"][number] => ({
  tur: "araclar",
  sureMs: 900,
  araclar: [
    {
      kimlik,
      ad: BILGISAYAR_ARACI,
      girdi: { action, app: "chrome" },
      bitti: true,
      hatali: false,
      ozet: null,
    },
  ],
});

/** One chat of each agent, so that all three are seen with the tool. */
export function ornekBilgisayar(ajan: AjanTuru): Oge[] {
  return [
    {
      tur: "kullanici",
      kimlik: 1,
      metin: "Chrome'da açık olan ders sayfasında geri tuşunu dene, sonucu yaz.",
    },
    {
      tur: "ajan",
      kimlik: 2,
      ajan,
      alt: "",
      parcalar: [
        izin(
          "p-1",
          { action: "open", app: "chrome", shown: { program: PROGRAM, element: null } },
          "normal",
          "allow_once",
        ),
        arac("a-1", "look"),
        { tur: "metin", metin: "Ders sayfası açık. Denemeden önce formu göndermem gerekiyor." },
        izin(
          "p-2",
          { action: "click", app: "chrome", x: 640, y: 420, shown: { element: "Cevabı gönder" } },
          "destructive",
        ),
      ],
    },
  ];
}
