import type { KopruMetinleri } from "./tr";

export const de: KopruMetinleri = {
  baslik: "Über Telegram schreiben",
  ayar: "Nachrichten an deinen Bot an einen Agenten geben",
  aciklama:
    "Du schreibst vom Handy an deinen eigenen Bot, und der Agent auf diesem Computer antwortet. Phoenix muss geöffnet bleiben.",
  once: "Füge zuerst deinen Bot hinzu.",
  bot: "Dein Bot",
  botNasil:
    "Schreib in Telegram /newbot an @BotFather und füge den Token, den du bekommst, hier ein.",
  botAciklama: "Sein Token liegt im Schlüsselbund des Betriebssystems.",
  belirtec: "Bot-Token",
  kaydet: "Speichern",
  kaldir: "Entfernen",
  baslangic: "Agent, der einen neuen Chat beginnt",
  projesiz: "Ohne Projekt; er arbeitet im eigenen temporären Ordner des Chats.",
  klasorSec: "Ordner wählen",
  projesizYap: "Ohne Projekt",
  ben: "Ich",
  sen: "Sieht alle deine Chats.",
  baskasi: "Sieht nur selbst begonnene Chats.",
  cikar: "Entfernen",
  kendiniEkle: "Dich selbst hinzufügen",
  kendiniEkleAciklama:
    "Du bekommst einen Code und schreibst ihn an deinen Bot. Wer keinen Code hat, bekommt keine Antwort.",
  baskasiniEkle: "Jemand anderen hinzufügen",
  baskasiUyari:
    "Abos von Claude und ChatGPT sind für eine Person; sie andere nutzen zu lassen, kann gegen die Bedingungen verstoßen.",
  ekle: "Hinzufügen",
  adi: "Name",
  kodAl: "Code holen",
  kod: (ad) => `Code: ${ad}`,
  kodNasil: (bot) =>
    `Schreib diesen Code in Telegram an den Bot @${bot}. Er gilt einmal und 10 Minuten lang.`,
  vazgec: "Abbrechen",
  izinler: "Meine Genehmigungen gelten auch, wenn ich aus Telegram schreibe",
  izinlerAciklama:
    "Solange das aus ist, wird jeder Befehl am Computer abgefragt. Schaltest du es ein, kann jeder, der dein Handy in der Hand hat, die von dir erlaubten Befehle ohne Rückfrage ausführen. Für andere, die du hinzufügst, gilt es nie. In einem Chat ohne Projekt wird weiterhin jeder Befehl abgefragt.",
  not: "Genehmigt wird nur am Computer, nie aus Telegram.",
  aksaklik: {
    token_refused:
      "Telegram nimmt den Token nicht mehr an. Entferne den Bot und füge ihn neu hinzu.",
    token_lost:
      "Der Token wurde im Schlüsselbund nicht gefunden. Entferne den Bot und füge ihn neu hinzu.",
    heard_elsewhere: "Ein anderes Programm hört diesen Bot auch ab. Schließ eines davon.",
    unreachable: "Telegram ist nicht erreichbar. Es wird erneut versucht.",
  },
  uyari: {
    baslik: "Schreiben über Telegram einschalten",
    ne: "Die Personen, die du hinzufügst, beginnen Chats und schreiben aus Telegram an einen Agenten.",
    risk: "Was du schreibst und was der Agent antwortet, läuft über die Server von Telegram. Wer dein Handy in die Hand nimmt, kann in deinem Namen schreiben.",
    koruma: "Schutz",
    korumalar: [
      "Nur Personen, die du mit einem Code hinzufügst; alle anderen bekommen nicht einmal eine Antwort",
      "Genehmigt wird nur am Computer",
      "Alte Nachrichten, die bei geschlossenem Phoenix kamen, werden nicht ausgeführt",
      "Auf deinem Computer wird keine Tür nach außen geöffnet",
    ],
    vazgec: "Abbrechen",
    ac: "Einschalten",
    kapat: "Schließen",
  },
  okunamadi: "Die Telegram-Einstellung konnte nicht gelesen werden",
  degismedi: "Die Telegram-Einstellung wurde nicht geändert",
  sorun: {
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
    vault_failed: "Der Schlüsselbund des Betriebssystems hat nicht geantwortet.",
    not_a_token:
      "Das sieht nicht wie ein Bot-Token aus. Füge genau das ein, was @BotFather dir gegeben hat.",
    token_refused: "Telegram kennt diesen Token nicht.",
    unreachable: "Telegram war nicht erreichbar. Prüfe dein Internet und versuche es erneut.",
    no_token: "Füge zuerst deinen Bot hinzu.",
    name_needed: "Schreib einen Namen mit höchstens 40 Buchstaben.",
    too_many_people: "Es können höchstens 10 Personen hinzugefügt werden.",
    folder_needed: "Dieser Agent kann nicht ohne Projekt arbeiten. Wähle einen Ordner.",
    no_such_folder: "Dieser Ordner wurde nicht gefunden.",
  },
  politika: "Die Richtlinie schaltet das Schreiben über Telegram aus.",
  denetimKisi: (sayi) =>
    sayi === 1 ? "1 Person kann schreiben" : `${sayi} Personen können schreiben`,
};
