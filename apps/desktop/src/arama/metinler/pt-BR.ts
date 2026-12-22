import type { AramaMetinleri } from "./tr";

export const ptBR: AramaMetinleri = {
  yerTutucu: "Pesquisar nas conversas",
  tumProjeler: "Todos os projetos",
  ajan: (ad) => `Agente: ${ad}`,
  hepsi: "todos",
  sonuc: (sayi) => (sayi === 1 ? "1 resultado" : `${sayi} resultados`),
  araniyor: "Pesquisando…",
  yok: "Nenhuma mensagem contém essas palavras.",
  hata: "A pesquisa falhou. Digite para tentar de novo.",
  maskelendi: "oculto",
  yerel: "A pesquisa é feita neste computador.",
  gez: "mover",
  ac: "abrir",
};
