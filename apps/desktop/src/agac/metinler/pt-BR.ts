import type { AgacMetinleri } from "./tr";

const mensagens = (sayi: number) => (sayi === 1 ? "1 mensagem" : `${sayi} mensagens`);

export const ptBR: AgacMetinleri = {
  agac: "Árvore da sessão",
  catalla: "Ramificar daqui",
  catal: (baslik) => `Ramo: ${baslik}`,
  catalSayisi: (sayi) => (sayi === 1 ? "1 ramo" : `${sayi} ramos`),
  kapat: "Fechar",
  okunuyor: "Lendo a árvore da sessão…",
  okunamadi: "Não foi possível ler a árvore da sessão.",
  dallar: "Ramos",
  asil: (mesaj) => `sessão original · ${mensagens(mesaj)}`,
  ayrildi: (saat, mesaj) => `separado na mensagem das ${saat} · ${mensagens(mesaj)}`,
  listedeDegil: "removida da lista",
  ozetYok: "Este ramo não tem resumo.",
  yaklasik: (token) => `cerca de ${token} tokens`,
  ozetleyen: "Modelo que escreve o resumo",
  ozetCikar: "Resumir",
  ozetCikiyor: "Resumindo…",
  yenidenOzet: "Resumir de novo",
  ozetKunyesi: (model, token) => `Resumo do ramo · ${model} · ${token} tokens gastos`,
  ozetEskidi: "O ramo continuou depois deste resumo.",
  ozetOlmadi: "Não foi possível fazer o resumo. Nada foi escrito em nenhuma sessão.",
  soyagaci: "Origem · quem iniciou quem",
  sen: "Você",
  oturumuActi: "abriu a sessão",
  senin: "a seu pedido",
  devirle: (ad) => `← ${ad}`,
  tasimayla: (ad) => `← ${ad} · movida`,
  catalIle: (ad) => `← ${ad} · ramo`,
  kayitDegismez: "Um ramo não altera o registro da sessão original.",
  dosyalarOrtak: "Os arquivos não são ramificados: as duas sessões trabalham na mesma pasta.",
  desteklenmeyen: "O botão não aparece em CLIs que não permitem ramificar.",
  ayrildigiYer: (saat, sar) => ["Separado na mensagem das ", sar(saat), " da sessão original"],
  asilDegismez: "o registro da sessão original não muda",
  asilaGit: "Ir para a sessão original",
  basladi: "O ramo começa aqui",
  kopya:
    "Não é o histórico da CLI, e sim uma cópia sem resumo: as mensagens acima são entregues ao agente como dados junto com sua primeira mensagem.",
  disaridaKalan: (sayi) =>
    sayi === 1
      ? "a mensagem mais antiga ficou de fora"
      : `as ${sayi} mensagens mais antigas ficaram de fora`,
  oncekiler: (sayi) =>
    sayi === 1 ? "Mostrar 1 mensagem anterior" : `Mostrar ${sayi} mensagens anteriores`,
  acilamadi: "Não foi possível abrir o ramo.",
};
