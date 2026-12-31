import { type DilSozleri, icinde, pesPese, tam } from "./dilSozleri";

export const de: DilSozleri = {
  karsiliklar: {
    buyur: ["Ich höre.", "Ja, ich höre zu.", "Ich bin da, sag an.", "Leg los."],
    cekilir: ["Alles klar, bis dann.", "Ich bin da, wenn du mich brauchst."],
    durdu: "Angehalten.",
    izin: {
      komut: "Ich muss einen Befehl ausführen.",
      dosya: "Ich muss eine Datei ändern.",
      program: "Ich muss in einem offenen Programm etwas tun.",
      baska: "Dafür brauche ich deine Erlaubnis.",
    },
    riskli: "Das kann riskant sein.",
    kabulMu: "Erlaubst du das?",
    basayimMi: (oge) => `„${oge}“, soll ich darauf klicken?`,
    elinle: "Das lässt sich vielleicht nicht rückgängig machen. Bestätige es bitte von Hand.",
    anlamadim: "Ja oder nein?",
    sormam: "Alles klar, ab jetzt frage ich nicht mehr.",
    sorarim: "Alles klar, ich frage wieder.",
    aciyorum: "Ich öffne es.",
    devam: (baslik) => `Alles klar, wir machen mit „${baslik}“ weiter.`,
    yeniSohbet: "Neuer Chat, ich höre.",
    sohbetYok: "So einen Chat habe ich nicht gefunden.",
    sesDuzeyi: (yuzde) => `Lautstärke ${yuzde} Prozent.`,
    parlaklik: (yuzde) => `Helligkeit ${yuzde} Prozent.`,
    pil: (yuzde, sarjda) => `Akku ${yuzde} Prozent${sarjda ? ", am Netz" : ""}.`,
    calanYok: "Gerade läuft nichts.",
    hangiSehir: "Für welche Stadt?",
    neZaman: "Wann soll ich dich erinnern?",
    bilgisayarAcayimMi:
      "Dafür muss ich deinen Computer benutzen, aber das ist ausgeschaltet. Soll ich es einschalten oder es im Hintergrund machen?",
    bilgisayarAcildi: "Ich habe die Computernutzung eingeschaltet und mache es jetzt.",
    arkadaYapiyorum: "Alles klar, ich mache es im Hintergrund.",
    arkadaOlmaz: "Ohne deine Programme kann ich das nicht machen.",
    vazgecildi: "Alles klar, dann lasse ich es.",
    bilgisayarAcilmadi: "Ich konnte es nicht einschalten. Sieh bitte in den Einstellungen nach.",
    tarayicida: (ad) => `Alles klar, Seiten öffne ich mit ${ad}.`,
    suAnki: (ad, caba) => `Gerade ist es ${ad}${caba ? `, Denkaufwand ${caba}` : ""}.`,
    modelOldu: (ad, caba) => `Alles klar, ab jetzt ${ad}${caba ? `, Denkaufwand ${caba}` : ""}.`,
    modelYok: "So ein Modell habe ich nicht gefunden.",
    modelOlmadi: "Ich konnte das Modell nicht wechseln.",
    modelCalisiyor: "Ich wechsle, sobald diese Arbeit fertig ist. Sag sonst zuerst Stopp.",
    oYapacak: (ad) => `Alles klar, das macht ${ad}.`,
    mikrofonKapandi: "Das Mikrofon ist aus. Mit dem Knopf auf der Insel schaltest du es ein.",
    hatirlatmaz: (varMiydi) =>
      varMiydi ? "Die Erinnerung ist gelöscht." : "Es ist keine Erinnerung gestellt.",
  },
  hep: ["Alles klar.", "Gern.", "Mache ich sofort.", "Okay."],
  saat: (saat) => `Es ist ${saat} Uhr.`,
  tarih: (tarih) => `Heute ist ${tarih}.`,
  yaninda: /phoenix|bitte|danke|jetzt|mal|okay|ok|gut|also|dann|hey/,
  evet: pesPese(
    "ja|jawohl|jep|ja (?:gerne?|klar|genau|mach(?: das| es)?|erlaubt)|gerne?|klar|genau|sicher|natürlich",
    "in ordnung|einverstanden|erlaubt|ich erlaube(?: es| das)?|mach(?: das| es)|tu(?: das| es)|erlauben|weiter|yes",
  ),
  hayir: pesPese(
    "nein|nee|ne|nö|auf keinen fall|niemals|lieber nicht|nicht|nein (?:nicht|lieber nicht|lass das|tu das nicht|mach das nicht)",
    "lass(?: das| es)|tu das nicht|mach das nicht|abgelehnt|ablehnen|warte|stopp?|abbrechen|no",
  ),
  hepsineEvet: tam(
    "frag(?:e)? (?:mich )?nicht mehr(?: nach)?|(?:ja )?(?:erlaube|ich erlaube) alles|alles erlaub(?:t|en)|mach alles ohne (?:zu fragen|nachfragen?|frage)",
  ),
  yineSor: tam("frag(?:e)? mich (?:wieder|vorher|zuerst)|frag wieder(?: nach)?"),
  dur: tam(
    "stopp?|halt|hör auf|hör(?:e)? damit auf|abbrechen|brich ab|brich das ab|anhalten|aufhören|lass(?: das| es)|nein stopp?|es reicht|genug",
  ),
  sus: tam(
    "sei still|ruhe|still|schon gut|verstanden|ich weiß|weiter|es reicht|genug|hör auf zu reden",
  ),
  cekil: tam(
    "geh weg|verschwinde|geh|zieh dich zurück|schließ dich|blende dich aus|versteck dich|geh schlafen|schlaf",
    "tschüss?|auf wiedersehen|bis (?:dann|später|bald|morgen)|gute nacht|das war(?:'s| es|s)|das ist alles|hör nicht(?: mehr)? zu",
  ),
  sonSoz: tam(
    "nein|nein danke|danke|vielen dank|nichts|das war(?:'s| es|s)|das ist alles|schon gut|passt|nö",
  ),
  vazgec: tam("vergiss es|egal|abbrechen|lass(?: es| gut sein| das)?|doch nicht|schon gut"),
  mikrofonKapat: tam(
    "(?:schalte? |mach )?(?:das |dein )?mikrofon (?:aus|abschalten|ausschalten|stumm)",
  ),
  soru: icinde(
    "was|wer|wen|wem|wie|wo|woher|wohin|wann|warum|wieso|welche[rsnm]?|such(?:e|en)?|finde|lies|zeig(?:e)?|erklär(?:e)?|vergleich(?:e)?|prüf(?:e)?",
  ),
  istek: icinde(
    "öffne|schließ(?:e)?|mach(?:e)?|schreib(?:e)?|zeichne|male?|erstell(?:e)?|änder(?:e)?|lösch(?:e)?|füg(?:e)?|start(?:e)?|speicher(?:e)?|schick(?:e)?|send(?:e)?|lad(?:e)?|installier(?:e)?|kopier(?:e)?|verschieb(?:e)?|übersetz(?:e)?|berechne|stell(?:e)?|spiel(?:e)?|bereite|bau(?:e)?|korrigier(?:e)?",
  ),
  emirler: [
    [
      "saat",
      tam("wie spät ist es|wie viel uhr ist es|wieviel uhr ist es|sag(?: mir)? die uhrzeit"),
    ],
    [
      "tarih",
      tam(
        "welche[rsn]? tag ist heute|welches datum (?:ist|haben wir) heute|der wievielte ist heute|den wievielten haben wir heute",
      ),
    ],
    [
      "yeniSohbet",
      tam("(?:öffne |starte |beginne |mach )?(?:einen )?neue[rn]? chat(?: auf| öffnen| starten)?"),
    ],
    [
      "louder",
      tam("(?:mach (?:es |die musik )?)?lauter|(?:die )?lautstärke (?:hoch|erhöhen|rauf)"),
    ],
    [
      "quieter",
      tam("(?:mach (?:es |die musik )?)?leiser|(?:die )?lautstärke (?:runter|verringern)"),
    ],
    ["mute", tam("(?:schalte? )?(?:den )?ton (?:aus|abschalten|stumm)|stumm(?:schalten)?")],
    ["play", tam("(?:spiel(?:e)?|starte) musik(?: ab)?|musik (?:an|abspielen|weiter)")],
    [
      "pause",
      tam(
        "(?:stopp?|halte|pausiere) die musik(?: an)?|musik (?:aus|stopp?|anhalten|pausieren)|pause",
      ),
    ],
    ["next", tam("nächste[rs]? (?:lied|song|titel|track)|(?:lied|song) überspringen")],
    ["previous", tam("(?:vorherige|letzte)[rs]? (?:lied|song|titel|track)")],
    [
      "battery",
      tam("wie voll ist (?:der|mein) akku|wie viel akku (?:habe ich|ist)(?: noch)?|akkustand"),
    ],
  ],
  ac: [
    /^(?:öffne|starte) (?:das programm |die app |den |die |das )?(.+)$/u,
    /^mach (?:den |die |das )?(.+) auf$/u,
  ],
};
