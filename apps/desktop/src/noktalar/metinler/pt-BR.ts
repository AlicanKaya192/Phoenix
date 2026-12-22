import type { NoktaMetinleri } from "./tr";

export const ptBR: NoktaMetinleri = {
  noktalar: "Pontos de controle",
  sayi: (sayi) => (sayi === 1 ? "1 ponto" : `${sayi} pontos`),
  kapat: "Fechar os pontos de controle",
  neden: {
    prompt: "após a mensagem",
    tool: "após uma ferramenta",
    before_restore: "antes de voltar",
    before_removal: "antes de remover",
    other: "manual",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "sem alterações" : sayi === 1 ? "1 arquivo" : `${sayi} arquivos`),
  buNoktayaDon: "Voltar a este ponto",
  onizleniyor: "Verificando o que mudaria…",
  aynisi: "A pasta já está como neste ponto.",
  yeniNokta: "O estado atual é guardado antes em um novo ponto; nada é apagado do registro.",
  gizliler: "Arquivos .env e de chaves nunca entram nos pontos.",
  vazgec: "Cancelar",
  geriYukle: "Restaurar",
  yukleniyor: "Restaurando…",
  yuklendi: "Restaurado. O estado anterior está no ponto do topo da lista.",
  dokunulmadi: (sayi) =>
    sayi === 1
      ? "1 arquivo não foi tocado: há no lugar dele algo que nenhum ponto guarda."
      : `${sayi} arquivos não foram tocados: há no lugar deles algo que nenhum ponto guarda.`,
  mesgul:
    "Um agente está trabalhando nesta pasta. Tente de novo quando o turno dele terminar ou depois de pará-lo.",
  olmadi: "Não foi possível restaurar.",
  okunuyor: "Lendo os pontos de controle…",
  okunamadi: "Não foi possível ler os pontos de controle.",
  bos: "Nenhum ponto ainda. Em um repositório git, um é criado após cada mensagem e cada ferramenta que altera arquivos.",
};
