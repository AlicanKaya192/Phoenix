import { yalin } from "./karsiliklar";
import type { SesliDil } from "./sesliAyari";

/** What is wished, by its verb, and what Phoenix says as it begins with that. */
const FIILLER: Record<SesliDil, readonly (readonly [RegExp, string])[]> = {
  tr: [
    [/^aç$/, "Açıyorum."],
    [/^kapat$/, "Kapatıyorum."],
    [/^çiz$/, "Çiziyorum."],
    [/^yaz$/, "Yazıyorum."],
    [/^araştır$/, "Araştırıyorum."],
    [/^(ara|bul)$/, "Arıyorum."],
    [/^oku$/, "Okuyorum."],
    [/^(incele|denetle)$/, "İnceliyorum."],
    [/^karşılaştır$/, "Karşılaştırıyorum."],
    [/^özetle$/, "Özetliyorum."],
    [/^düzelt$/, "Düzeltiyorum."],
    [/^düzenle$/, "Düzenliyorum."],
    [/^hazırla$/, "Hazırlıyorum."],
    [/^oluştur$/, "Oluşturuyorum."],
    [/^ekle$/, "Ekliyorum."],
    [/^değiştir$/, "Değiştiriyorum."],
    [/^hesapla$/, "Hesaplıyorum."],
    [/^çevir$/, "Çeviriyorum."],
    [/^boya$/, "Boyuyorum."],
    [/^başlat$/, "Başlatıyorum."],
    [/^çalıştır$/, "Çalıştırıyorum."],
    [/^topla$/, "Topluyorum."],
    [/^(yap|hallet|çöz|başla)$/, "Başlıyorum."],
  ],
  en: [
    [/^open$/, "Opening it."],
    [/^close$/, "Closing it."],
    [/^draw$/, "Drawing it."],
    [/^write$/, "Writing it."],
    [/^research$/, "Looking into it."],
    [/^(search|find|look)$/, "Searching."],
    [/^read$/, "Reading it."],
    [/^(review|check|inspect)$/, "Checking it."],
    [/^compare$/, "Comparing them."],
    [/^summarize$/, "Summing it up."],
    [/^fix$/, "Fixing it."],
    [/^edit$/, "Editing it."],
    [/^prepare$/, "Preparing it."],
    [/^create$/, "Creating it."],
    [/^add$/, "Adding it."],
    [/^change$/, "Changing it."],
    [/^calculate$/, "Working it out."],
    [/^translate$/, "Translating it."],
    [/^paint$/, "Painting it."],
    [/^(start|run)$/, "Starting it."],
    [/^(do|make|solve|build)$/, "On it."],
  ],
};

/**
 * What Phoenix says at once to a wish, by what is wished; `null` where nothing would fit. The verb
 * stands at the end in Turkish and at the beginning in English, and it has to stand there: "çiz"
 * in the middle is of another sentence.
 */
export function tepki(metin: string, dil: SesliDil): string | null {
  // "Do you know …?" is a question, and "yazar mısın?" is none.
  if (dil === "en" && metin.trim().endsWith("?")) {
    return null;
  }
  const sozler = yalin(metin).split(" ");
  const fiil = (dil === "tr" ? sozler.at(-1) : sozler[0]) ?? "";
  return FIILLER[dil].find(([kalip]) => kalip.test(fiil))?.[1] ?? null;
}
