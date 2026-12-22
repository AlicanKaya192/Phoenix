import type { CamMetinleri } from "./tr";

export const ptBR: CamMetinleri = {
  grup: "Fundo e vidro",
  anahtar: "Imagem de fundo e vidro",
  anahtarAciklama:
    "Coloca uma imagem atrás da janela; a conversa e a barra lateral viram vidro fosco. Vem desativado.",
  saydamlikAzaltilmis:
    "O vidro não está sendo aplicado porque o seu sistema está configurado para reduzir a transparência.",
  onizleme: "Prévia",
  ornek: {
    oturumlar: "Sessões",
    seciliOturum: "Botão voltar na aula",
    ikinciOturum: "Esquema ao vivo: aulas de SQL",
    ucuncuOturum: "Rascunho do CHANGELOG 2.1.1",
    anaMetin: "O texto principal fica assim sobre o vidro",
    ikincilMetin: "Texto secundário: horários, dicas e linhas de status",
    opak: "Código, diferenças e aprovações continuam opacos",
    yaz: "Escreva para o Phoenix",
  },
  okunurluk: "Legibilidade",
  okunurlukNotu: "no ponto mais difícil da imagem escolhida",
  anaMetin: "Texto principal",
  ikincilMetin: "Texto secundário",
  esik: (oran: string) =>
    `É preciso pelo menos ${oran} (WCAG AA); a cobertura mínima é calculada a partir disso.`,
  gorsel: "Imagem",
  gorselNotu: "do seu computador; não é enviada para a internet",
  manzaralar: { "kor-vadisi": "Vale das Brasas", "ogle-yaylasi": "Campina do Meio-Dia" },
  dosyadanSec: "Escolher arquivo",
  bulunamadi: (dosya: string) => `${dosya} não encontrado`,
  acilamadi: (dosya: string) => `Não foi possível abrir ${dosya}`,
  ortuCekildi: {
    karsit: "Esta imagem tem áreas muito claras e muito escuras.",
    diger: "Esta imagem precisa de uma cobertura maior.",
    sonuc: (taban: string) =>
      `Abaixo de ${taban} de cobertura, o texto secundário fica ilegível; a cobertura mínima subiu e a cobertura foi ajustada para ela.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "O arquivo que você escolheu não está mais lá.", aciklama: "" },
    unreadable: {
      baslik: "Não foi possível abrir a imagem.",
      aciklama: "O arquivo está corrompido ou não pode ser lido.",
    },
    too_large: {
      baslik: "A imagem é grande demais.",
      aciklama: "O limite é de 20 MB e 64 megapixels.",
    },
    unsupported: {
      baslik: "Este arquivo não pode ser usado.",
      aciklama: "Só é possível abrir imagens PNG, JPEG e WebP.",
    },
    failed: {
      baslik: "Não foi possível carregar a imagem.",
      aciklama: "O Phoenix não conseguiu acessar o arquivo.",
    },
  },
  hazirDonuldu: "Uma imagem pronta está sendo usada no lugar.",
  yenidenSec: "Escolher de novo",
  ortu: "Cobertura",
  ortuNotu: "um valor menor mostra mais da imagem",
  taban: (yuzde: string) => `mínimo ${yuzde}`,
  bulaniklik: "Desfoque",
  camNerede: "Onde fica o vidro",
  yer: { hepsi: "Conversa e barra lateral", kenar: "Só a barra lateral" },
  dip: "Código, diferenças, aprovações e a caixa de mensagem ficam sempre opacos. A cobertura mínima é calculada pelas partes mais clara e mais escura da imagem escolhida; não dá para ficar abaixo dela.",
};
