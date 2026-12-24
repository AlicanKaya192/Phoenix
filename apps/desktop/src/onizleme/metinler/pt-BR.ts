import type { OnizlemeMetinleri } from "./tr";

export const ptBR: OnizlemeMetinleri = {
  onizleme: "Prévia",
  adres: "Endereço",
  yenile: "Recarregar",
  kapat: "Fechar a prévia",
  yerel: "local",
  dis: "externo",
  kip: "Modo da prévia",
  gezin: "Navegar",
  tasarim: "Design",
  bosBaslik: "Digite o endereço do seu servidor",
  bosAciklama:
    "Só páginas deste computador abrem sem perguntar. O que a página carrega de fora (fontes, imagens) não é perguntado.",
  sec: "Clique em um elemento da página.",
  secilen: "Elemento escolhido",
  disMetin: "texto de fora · vai ao agente como dado",
  istek: "O que deve mudar?",
  nasilGider: "O que você escreve vai como mensagem; o texto do elemento, como dado.",
  sohbetYok: "Abra uma conversa para enviar.",
  ayri: "A prévia roda à parte; não alcança os arquivos nem as permissões do Phoenix.",
  disBaslik: "Abrir um endereço externo?",
  disAciklama: "A prévia está indo para um endereço fora deste computador:",
  disUyari:
    "O site vê sua visita e o endereço IP deste computador. A permissão vale só para este site e esta prévia.",
  vazgec: "Cancelar",
  ac: "Abrir",
  politikaKapali: "O arquivo de política deste computador bloqueia endereços externos.",
  acilmaz:
    "Este endereço não abre na prévia. Só páginas http e https, e nunca as do próprio Phoenix.",
  acilamadi: "Não foi possível abrir a prévia.",
  gonderilemedi: "A mensagem não foi enviada. O que você escreveu continua aqui.",
  anlat: (ajan) => (ajan === null ? "Dizer ao agente" : `Dizer a ${ajan}`),
};
