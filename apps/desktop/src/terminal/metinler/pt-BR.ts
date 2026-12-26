import type { TerminalMetinleri } from "./tr";

export const ptBR: TerminalMetinleri = {
  terminal: "Terminal",
  yeni: "Novo terminal",
  sekmeyiKapat: (ad) => `Fechar o terminal ${ad}`,
  kapat: "Fechar o terminal",
  yukseklik: "Altura do terminal",
  gormez: "Os agentes não veem este terminal nem digitam nele",
  uzaktanAcilmaz:
    "Só funciona nesta janela, nunca pelo celular ou por outro computador. O Phoenix não passa nenhuma de suas chaves ao terminal.",
  aciliyor: "Abrindo o terminal…",
  acilamadi: "Não foi possível abrir o terminal.",
  secili: (satir) => (satir === 1 ? "1 linha selecionada" : `${satir} linhas selecionadas`),
  maskelenir: "O que parece segredo é ocultado antes.",
  sohbetYok: "Abra uma conversa em que você possa escrever.",
  cokUzun: "A seleção é longa demais. Selecione menos.",
  dolu: "Não cabe mais nada na mensagem. Remova uma citação antes.",
  vazgec: "Cancelar",
  mesajaEkle: "Adicionar à mensagem",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "Adicionado à sua mensagem."
      : `Adicionado à sua mensagem. ${gizlenen} ${gizlenen === 1 ? "valor que parecia secreto foi ocultado" : "valores que pareciam secretos foram ocultados"}.`,
  eklenemedi: "Não foi possível adicionar à mensagem.",
  kapatilsinMi: "Fechar o terminal?",
  calisiyor: "Um programa ainda está rodando nele:",
  durdur: "Parar o programa e fechar",
  gizle: "Ocultar o painel e deixar o programa rodando",
  uygula: "Aplicar",
};
