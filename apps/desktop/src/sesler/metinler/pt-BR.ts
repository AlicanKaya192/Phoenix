import type { SesMetinleri } from "./tr";

export const ptBR: SesMetinleri = {
  grup: "Sons de notificação",
  durum: { acik: "ligados", kapali: "desligados" },
  aciklama: "Com os sons desligados, nada faz barulho.",
  secenekler: "Opções de som",
  olaylar: {
    onay: "Aguardando permissão",
    bitti: "Concluído",
    hata: "Erro",
    mesaj: "Mensagem entre agentes",
  },
  sesler: {
    "kisa-can": "Sino curto",
    yumusak: "Suave",
    "iki-vurus": "Duas batidas",
    yok: "Nenhum",
  },
  dinle: (olay) => `Ouvir: ${olay}`,
  ozelZil: "Seu próprio som",
  ozelZilAciklama:
    "Só um arquivo de som que você escolhe neste computador. Endereços e downloads não são aceitos.",
  dosyaSec: "Escolher arquivo",
  duzey: "Volume",
  sorunlar: {
    missing: "O arquivo escolhido não está mais lá.",
    unreadable: "O arquivo está danificado ou não pode ser lido.",
    too_large: "O arquivo é grande demais; o máximo é 2 MB.",
    unsupported: "Só arquivos WAV e MP3 são tocados.",
    failed: "O Phoenix não conseguiu acessar o arquivo.",
  },
  hazirDonuldu: "Um som pronto toca no lugar.",
};
