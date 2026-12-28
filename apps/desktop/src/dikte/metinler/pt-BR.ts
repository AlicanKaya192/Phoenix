import type { DikteMetinleri } from "./tr";

export const ptBR: DikteMetinleri = {
  sesleYaz: "Ditar",
  dil: "Idioma do ditado",
  dilAciklama: "O idioma em que você fala ao microfone da caixa de mensagem.",
  aciliyor: "Abrindo o microfone…",
  ilkYazi: "Ouvindo. As primeiras palavras podem levar alguns segundos; continue falando.",
  dinliyor: "Ouvindo. O texto é escrito a cada pausa; pressione Esc ou o microfone para terminar.",
  bitiyor: "Escrevendo suas últimas palavras…",
  dosyaYok: (boyut) =>
    `Para ditar, primeiro é preciso baixar o modelo de escuta: ${boyut}, uma única vez, de huggingface.co. Sua voz vira texto neste computador e não é guardada.`,
  sorun: {
    no_microphone: "Nenhum microfone encontrado. Conecte um e tente de novo.",
    gone: "A escuta parou de forma inesperada. O que foi escrito continua aí; você pode começar de novo.",
    baslamadi: "Não foi possível iniciar a escuta. Tente de novo.",
  },
};
