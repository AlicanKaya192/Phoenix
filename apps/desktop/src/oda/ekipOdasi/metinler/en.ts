import type { EkipOdasiMetinleri } from "./tr";

export const en: EkipOdasiMetinleri = {
  bolumler: "Team view",
  grafik: "Map",
  oda: "Room",
  projeYok: "Pick a project folder first to see its room.",
  okunuyor: "Reading the room…",
  okunamadi: "The room could not be read.",
  yenidenDene: "Try again",
  kapali: {
    baslik: (proje) => `${proje}: the room is closed`,
    ne: "In the room you and the agents working on this project write to each other and keep shared notes.",
    uyari:
      "Messages go to the other agents, and so to their providers. Agents can start turns for each other, so quota runs out faster.",
    sinir: (tur) =>
      `You are asked the first time one agent gives another work. Nobody can use another's permissions, and after ${tur} turns they all wait for you.`,
    ac: "Open the room",
  },
  odayiKapat: "Close the room",
  zincir: (tur, enCok) => `chain ${tur} / ${enCok}`,
  zincirNedir: (enCok) =>
    `Turns the agents have started for each other since you last wrote in the room. At ${enCok} they stop.`,
  zincirDoldu:
    "The agents cannot start more turns for each other. Write in the room to let them go on.",
  liderModu: "Leader mode",
  katilan: (sayi) => (sayi === 1 ? "1 agent · you" : `${sayi} agents · you`),
  veriNotu: "agents' messages are passed on as data",
  mesajYok: "No messages in the room yet.",
  sen: "You",
  lider: "leader",
  gorev: "task",
  mesaj: "message",
  yanitGerekmez: "no reply needed",
  turBaslamadi: "no turn was started",
  yolda: "waiting its turn",
  ulasmadi: "did not reach the agent",
  yaz: "Write to the room; use @ to address one agent",
  gonder: "Send",
  yanitGerekmiyor: "No reply needed",
  uyeler: "Agents in the room",
  odayaYaz: (ad) => `Write to the room instead of ${ad}`,
  alan: {
    kimse: "The message shows in the room and starts no turn.",
    biri: (ad) => `${ad} gets a turn with this message.`,
    lider: (ad) => `The leader, ${ad}, gets a turn with this message.`,
    hepsi: (sayi) =>
      sayi === 1
        ? "The one agent in the room gets a turn with this message."
        : `Each of the ${sayi} agents in the room gets a turn with this message.`,
    bos: "No agent is running in the room now; the message stays there.",
  },
  ret: {
    closed: "The room is closed, so nothing was written.",
    empty: "There is nothing to write.",
    too_long: "Too long, so nothing was written. Shorten it and try again.",
    secret: "Not written: it holds something shaped like a key or a password.",
    gone: "Not written: that agent no longer runs.",
    too_many_notes: "The room cannot hold more notes. Delete a few first.",
  },
  ulasilamadi: "Phoenix did not answer. What you wrote is still here; try again.",
  liderKarti: {
    baslik: "Leader",
    butce: (enCok) => `the chain ends at ${enCok} in leader mode too`,
    senSectin: "your choice",
    yok: "No leader",
    yokAciklama: "Each agent answers you and the agent that wrote to it.",
    calismiyor: "The leader is not running now",
    calismiyorAciklama: "It leads again once its chat goes on; or choose another.",
    yalnizSen: "Only you choose the leader; agents cannot change it.",
    kapaliGelir: "Leader mode is off by default.",
  },
  liderPenceresi: {
    baslik: "Turn on leader mode",
    aciklama:
      "The agent you choose shares out the work and sets the order. Agents write to each other more, so quota runs out faster.",
    secim: "Leader · only you choose",
    yetki: "The leader has each agent work with its own permissions at most; it can grant none.",
    ac: "Turn on",
    ajanYok: "Start an agent in this project first to choose a leader.",
  },
  notlar: {
    baslik: "Room memory",
    sayi: (sayi) => (sayi === 1 ? "1 note" : `${sayi} notes`),
    bos: "No notes yet.",
    yeni: "A short note everyone should know",
    ekle: "Add note",
    aciklama:
      "Every note shows who wrote it and can be deleted. Notes are passed to agents as data.",
    sil: (metin) => `Delete note: ${metin}`,
    silinsinMi: "Delete it for good?",
    evet: "Delete",
    vazgec: "Cancel",
  },
  bekleme: {
    baslik: "Watching and waiting",
    sayi: (sayi) => (sayi === 1 ? "1 agent" : `${sayi} agents`),
    bos: "No agent is waiting now.",
    bitince: (ad) => `waiting: for ${ad} to end its turn`,
    bitinceYaDaSen: (ad) => `waiting: for ${ad} to end or need you`,
    izliyor: (yol) => `watching: ${yol}`,
    bekliyor: "waiting",
    yalnizOkur: "only reads",
    aciklama:
      "An agent that watches only reads. One that waits gets its turn once what it waits for has happened.",
    haber: "news",
    bitti: (ad) => `${ad} has ended its turn.`,
    kapandi: (ad) => `${ad} no longer runs.`,
    seniBekliyor: (ad) => `${ad} is waiting for you.`,
    degistirdi: (ad, dosyalar) => `${ad} changed: ${dosyalar}`,
    buTurdaOkur: "Only reads in this turn",
  },
  sohbette: {
    odadan: "From the room",
    sinirli: (ad) => `In this turn it may do no more than ${ad}`,
  },
  izin: {
    baslik: (ajan, kime) => `${ajan} wants to give ${kime} work from the room`,
    metin: "The message to send",
    ilk: (kime) =>
      `The first message between these two. If you say yes, ${kime} gets a turn and later ones are not asked about.`,
  },
  denetim: (sayi) =>
    sayi === 0
      ? "No project's room is open"
      : `Rooms open in ${sayi} ${sayi === 1 ? "project" : "projects"}`,
  arac: {
    yazdi: (kime) => `wrote in the room → ${kime}`,
    okudu: "read the room",
    not: "left a note in the room",
    sordu: "asked for a decision",
    bekliyor: "waits for news",
  },
  tirmanis: {
    ad: "step by step",
    soruldu: (ad, saat) => `${ad} was asked · ${saat}`,
    birakti: "left it to you",
    simdi: "You are asked · now",
    yetkisiz: "Your answer is only a decision; it gives no agent a new permission.",
  },
};
