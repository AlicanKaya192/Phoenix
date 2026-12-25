import type { BelgeMetinleri } from "./tr";

export const ptBR: BelgeMetinleri = {
  yorum: "Seu comentário",
  yerTutucu: "O que deve mudar aqui?",
  gonder: (ajan) => `Enviar ao ${ajan}`,
  vazgec: "Cancelar",
  gitmedi: "O comentário não foi enviado. O que você escreveu continua aqui.",
  modelSonra: "O agente está trabalhando: outro modelo começa na próxima rodada.",
  ipucu: "Clique em um trecho e escreva o que deve mudar; só esse trecho será alterado.",
  duzenlemeIpucu: "Clique em uma parte para mudar a forma dela à mão ou escreva o que deve mudar.",
  kaydedilmedi:
    "A alteração não foi salva: o documento mudou nesse meio-tempo. Esta é a versão atual.",
  bicim: "Formato",
  bicimler: { kalin: "Negrito", italik: "Itálico", baslik: "Título", liste: "Lista" },
  baglanti: "Link",
  adres: "Endereço do link",
  baglantiYap: "Adicionar o link",
  genislik: "Largura do painel",
  genislikIpucu: "Arraste para mudar a largura, clique duas vezes para voltar à original",
};
