import type { YonlendirmeMetinleri } from "./tr";

export const de: YonlendirmeMetinleri = {
  eklerle: "Wörter auch in anderen Formen finden",
  eklerleAciklama:
    "Eine Regel mit „Test“ passt auch auf „Tests“ und „testen“, in allen Sprachen von Phoenix. Ist dies aus, zählt nur das Wort selbst.",
  baslik: "Modellwahl nach Regeln",
  anahtar: "Modell nach Größe der Aufgabe wählen",
  uyari:
    "Danach geht jede Aufgabe an das Modell, das deine Regeln wählen; Aufgabe und Code können an einen anderen Anbieter gehen.",
  acBasligi: "Sollen die Regeln das Modell wählen?",
  acNotu: "In einem Chat, dessen Modell du selbst gewählt hast, gelten keine Regeln.",
  ac: "Einschalten",

  kurallar: "Regeln · von oben, der erste Treffer wählt",
  ornek: "Beispiel: bei eingeschaltetem Schalter",
  sira: "Platz",
  kosul: "Bedingung",
  kademeVeModel: "Stufe und Modell",
  kademeler: { light: "Leicht", medium: "Mittel", heavy: "Schwer" },
  bos: "Noch keine Regeln. Ohne Regel startet jeder neue Chat mit dem Modell unten.",
  hicbiri: "Wenn keine passt",
  hicbiriAciklama: "Damit startet ein neuer Chat; ein offener behält sein Modell.",
  varsayilaniDuzenle: "Zeile für „keine passt“ bearbeiten",
  secenekler: (kural) => `${kural}: Optionen`,
  duzenle: "Bearbeiten",
  yukari: "Nach oben",
  asagi: "Nach unten",
  kendiSecer: (ajan) => `${ajan} · wählt sein Modell selbst`,
  tasindi: (kural, sira) => `${kural}: jetzt Platz ${sira}`,

  isTarifi: "Aufgabe",
  isTarifiOrnegi: "Schreib eine Aufgabe; nichts startet, du siehst nur, welche Regel wählt.",
  planAcikmis: "So testen, als käme zuerst ein Plan",
  secenKural: "Es wählt Regel:",
  eslesenYok: "Keine Regel passt:",
  sorulur: "du wirst vorher gefragt",

  yukseltme: "Höhere Stufe",
  sor: "Vor einem teureren Modell fragen",
  sorAciklama: "Wählt eine Regel eine teurere Stufe, hält die Aufgabe an und du wirst gefragt.",

  ozet: {
    biri: (kelimeler) => `wenn eines davon vorkommt: ${kelimeler}`,
    hepsi: (kelimeler) => `wenn alle davon vorkommen: ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `wenn die Nachricht mindestens ${n} Zeichen hat`,
      enCok: (n) => `wenn die Nachricht höchstens ${n} Zeichen hat`,
      arasi: (a, b) => `wenn die Nachricht ${a} bis ${b} Zeichen hat`,
    },
    dosya: {
      enAz: (n) => `bei mindestens ${n} Dateien`,
      enCok: (n) => `bei höchstens ${n} Dateien`,
      arasi: (a, b) => `bei ${a} bis ${b} Dateien`,
    },
    plan: "wenn zuerst ein Plan kommt",
  },

  form: {
    yeni: "Regel hinzufügen",
    duzenle: "Regel bearbeiten",
    varsayilan: "Wenn keine passt",
    ad: "Bedingung",
    adYardimi: "In deinen Worten. Ob sie passt, entscheiden die Felder darunter.",
    biri: "Eines dieser Wörter kommt vor",
    hepsi: "Alle diese Wörter kommen vor",
    kelimeYardimi: "Mit Komma trennen. Gesucht werden ganze Wörter, groß oder klein.",
    uzunluk: "Länge der Nachricht, Zeichen",
    dosya: "Angehängte oder genannte Dateien",
    enAz: "mindestens",
    enCok: "höchstens",
    plan: "Zuerst muss ein Plan kommen",
    kademe: "Stufe",
    kademeYardimi: "Die Reihenfolge der Kosten legst du fest; Phoenix kennt keine Preise.",
    ajan: "Agent",
    model: "Modell",
    modelYukleniyor: "Die Modellliste kommt gleich",
    modelAlinamadi: "Die Modellliste war nicht lesbar",
    listedeYok: "nicht in der Liste",
    kaydet: "Speichern",
    eksik: {
      ad: "Gib der Bedingung einen Namen.",
      kosul: "Fülle mindestens eine Bedingung aus.",
      sira: "„Mindestens“ darf nicht größer sein als „höchstens“.",
      model: "Wähle ein Modell.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `Die Richtliniendatei erlaubt ${ajan} nicht`,
    agent_not_ready: (ajan) => `${ajan} ist nicht verbunden`,
    model_gone: (model) => `Dieses Modell steht nicht mehr in der Liste: ${model}`,
    local_model_off: (model) => `Dieses lokale Modell ist nicht eingeschaltet: ${model}`,
    needs_project: (ajan) => `${ajan} arbeitet nicht ohne Projekt`,
  },

  kart: {
    baslik: "Zu einem teureren Modell wechseln?",
    kural: (no, ad) => `Regel ${no} · ${ad}`,
    kademe: (once, sonra) => `${once} → ${sonra} in deiner Reihenfolge`,
    kademesiz: (sonra) => `${sonra} in deiner Reihenfolge`,
    evet: (model) => `Ja, für diese Aufgabe zu ${model} wechseln`,
    hayir: (model) => `Nein, mit ${model} weitermachen`,
    hayirYeni: (model) => `Nein, mit ${model} starten`,
    not: "Deine Nachricht wurde nicht gesendet. Ohne dein Ja wechselt das Modell nicht.",
    durdu: "Nachricht nicht gesendet",
    durduNotu:
      "Die Regel wurde nicht übersprungen und kein anderes Modell versucht. Korrigiere Regel oder Agent und sende erneut.",
    kurallariAc: "Regeln öffnen",
  },

  secti: {
    picked: (no) => `von Regel ${no} gewählt`,
    approved: (no) => `Regel ${no} · du hast zugestimmt`,
    declined: (no) => `Regel ${no} · du hast abgelehnt`,
    other_agent: (no) => `Regel ${no} · will anderen Agenten, unverändert`,
    varsayilan: "keine Regel passte",
  },
  kuralNo: (no) => `Regel ${no}`,

  kurallarSecsin: "Regeln wählen lassen",
  cip: "Regeln wählen das Modell",
};
