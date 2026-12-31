import { EK_DILLER } from "./diller";
import { beklemeTuru, yalin } from "./karsiliklar";
import type { AnaDil, SesliDil } from "./sesliAyari";

/** What fits any wish. */
const HEP: Record<SesliDil, readonly [string, string, string, string]> = {
  tr: ["Tamam.", "Tabii.", "Hemen yapıyorum.", "Olur."],
  en: ["Right away.", "Sure.", "On it.", "Of course."],
  de: EK_DILLER.de.hep,
  fr: EK_DILLER.fr.hep,
  id: EK_DILLER.id.hep,
  ja: EK_DILLER.ja.hep,
  ko: EK_DILLER.ko.hep,
  "pt-BR": EK_DILLER["pt-BR"].hep,
  ru: EK_DILLER.ru.hep,
  zh: EK_DILLER.zh.hep,
};

/** What is said again and again, to be had at once. */
export const hazirTepkiler = (dil: SesliDil): readonly string[] => HEP[dil];

/** What is wished, by its verb, and what Phoenix says as it begins with that. */
const FIILLER: Record<AnaDil, readonly (readonly [RegExp, string])[]> = {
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
    [/^gönder$/, "Gönderiyorum."],
    [/^paylaş$/, "Paylaşıyorum."],
    [/^çal$/, "Çalıyorum."],
    [/^kaydet$/, "Kaydediyorum."],
    [/^sil$/, "Siliyorum."],
    [/^indir$/, "İndiriyorum."],
    [/^kur$/, "Kuruyorum."],
    [/^taşı$/, "Taşıyorum."],
    [/^kopyala$/, "Kopyalıyorum."],
    [/^ayarla$/, "Ayarlıyorum."],
    [/^koy$/, "Koyuyorum."],
    [/^getir$/, "Getiriyorum."],
    [/^etiketle$/, "Etiketliyorum."],
    [/^(yap|hallet|çöz|başla|bitir|tamamla|et)$/, "Başlıyorum."],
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
    [/^send$/, "Sending it."],
    [/^share$/, "Sharing it."],
    [/^play$/, "Playing it."],
    [/^save$/, "Saving it."],
    [/^delete$/, "Deleting it."],
    [/^download$/, "Downloading it."],
    [/^install$/, "Installing it."],
    [/^move$/, "Moving it."],
    [/^copy$/, "Copying it."],
    [/^set$/, "Setting it."],
    [/^(do|make|solve|build|finish|tag)$/, "Starting now."],
  ],
};

/**
 * What Phoenix may say at once to a wish, one after the other so that it is not always the same;
 * `null` where nothing would fit. It is short and says nothing of the wish again but for its verb:
 * who spoke knows what they said. The verb
 * stands at the end in Turkish and at the beginning in English, and it has to stand there: "çiz"
 * in the middle is of another sentence.
 */
export function tepkiler(metin: string, dil: SesliDil): readonly string[] | null {
  if (dil !== "tr" && dil !== "en") {
    return beklemeTuru(metin) === "yap" ? HEP[dil] : null;
  }
  // "Do you know …?" is a question, and "yazar mısın?" is none.
  if (dil === "en" && metin.trim().endsWith("?")) {
    return null;
  }
  const sozler = yalin(metin).split(" ");
  const fiil = (dil === "tr" ? sozler.at(-1) : sozler[0]) ?? "";
  const yapiyor = FIILLER[dil].find(([kalip]) => kalip.test(fiil))?.[1];
  if (yapiyor === undefined) {
    return null;
  }
  const icinde = yapiyor.charAt(0).toLocaleLowerCase(dil) + yapiyor.slice(1);
  const [peki, tabii, hemen, elbette] = HEP[dil];
  return dil === "tr"
    ? [peki, `Hemen ${icinde}`, tabii, `Tamam, ${icinde}`, hemen, elbette]
    : [peki, yapiyor, tabii, `Okay, ${icinde}`, hemen, elbette];
}
