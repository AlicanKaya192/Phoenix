import type { CanliMetinleri } from "./tr";

export const ptBR: CanliMetinleri = {
  ad: "Código e resultado ao vivo",
  kod: "Código",
  sonuc: "Resultado",
  gizle: "Ocultar",
  onceki: "Anterior",
  sonraki: "Próximo",
  kodYok: "Quando o agente escreve um arquivo, o código aparece aqui.",
  sonucYok:
    "Quando o agente executa um comando, o resultado aparece aqui. Os valores de um treinamento são desenhados em linhas.",
  calisiyor: "Executando…",
  ciktiYok: "Terminou sem saída.",
  olcum: (ad, sayi) => `${ad}, ${sayi} valores`,
};
