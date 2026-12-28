import type { DikteMetinleri } from "./tr";

export const en: DikteMetinleri = {
  sesleYaz: "Dictate",
  dil: "Dictation language",
  dilAciklama: "The language you speak to the microphone in the message box.",
  aciliyor: "Opening the microphone…",
  ilkYazi: "Listening. The first words may take a few seconds; keep talking.",
  dinliyor: "Listening. It writes whenever you pause; press Esc or the microphone to finish.",
  bitiyor: "Writing your last words…",
  dosyaYok: (boyut) =>
    `To dictate, the listening model has to be downloaded first: ${boyut}, once, from huggingface.co. Your voice is turned into text on this computer and is not kept.`,
  sorun: {
    no_microphone: "No microphone found. Connect one and try again.",
    gone: "Listening stopped unexpectedly. What was written is still there; you can start again.",
    baslamadi: "Listening could not be started. Try again.",
  },
};
