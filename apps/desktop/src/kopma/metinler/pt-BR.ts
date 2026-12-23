import type { KopmaMetinleri } from "./tr";

export const ptBR: KopmaMetinleri = {
  kapandi: (ad: string) => `O processo do ${ad} terminou de forma inesperada`,
  yenidenBaglandi: (sayi: number) => `Reconectado · registro completo, ${sayi} eventos`,
  yaridaKaldi: "interrompida",
  baslik: (sayi: number) =>
    sayi === 1
      ? "Uma chamada de ferramenta foi interrompida"
      : `${sayi} chamadas de ferramenta foram interrompidas`,
  seninKararin: (ad: string) => `${ad} · você decide`,
  aciklama: (sayi: number) =>
    sayi === 1
      ? "Esta chamada estava em execução quando o processo terminou; não se sabe até onde ela foi. O Phoenix nunca repete sozinho uma chamada interrompida."
      : "Estas chamadas estavam em execução quando o processo terminou; não se sabe até onde elas foram. O Phoenix nunca repete sozinho chamadas interrompidas.",
  yenidenCalistir: "Executar de novo",
  baskaSoyle: "Não, não execute; eu escrevo o que fazer",
  yinelendi: "nova execução pedida",
  yinelenmedi: "não executada de novo",
  surdurulemedi: (ad: string) => `A sessão do ${ad} não pode continuar de onde parou`,
  surdurulemediAciklama:
    "O Phoenix não conseguiu se reconectar neste turno. A conversa continua registrada e nada foi apagado. Se você escrever uma nova mensagem, ele tenta mais uma vez.",
  yeniOturum: "Iniciar nova sessão",
};
