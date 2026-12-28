import type { ProjesizMetinleri } from "./tr";

export const ptBR: ProjesizMetinleri = {
  projesiz: "Sem projeto",
  projesizOturum: "Sessão sem projeto",
  geciciKlasor: "pasta temporária",
  aciklama:
    "Para trabalhos que não precisam de projeto; o agente começa em uma pasta temporária vazia.",
  basla: "Começar sem projeto",
  yer: "Local da sessão",
  yeniSohbet: "Nova conversa",
  acilis: "Sobre o que vamos falar?",
  acilisNotu:
    "O agente só mexe em arquivos na pasta temporária desta conversa. Comandos podem ir além dela, por isso cada um é perguntado a você.",
  hazirlaniyor: "Preparando a pasta temporária…",
  hazirlanamadi: "Não foi possível criar a pasta temporária.",
  yenidenDene: "Tentar de novo",
  sinir: "As ferramentas de arquivo do agente só leem e gravam nesta pasta temporária.",
  kabuk:
    "Comandos de shell podem sair da pasta; o Phoenix não consegue impedir isso e, por isso, pergunta a você sobre cada comando.",
  silinmez: "O Phoenix não apaga esta pasta.",
  disariOkur: (ajan) =>
    `${ajan} só altera arquivos na pasta temporária desta conversa; outros arquivos do seu computador ele pode ler sem perguntar.`,
  ajanOlmaz: (ajan) =>
    `O ${ajan} não pode ser usado sem projeto: o agente de um plugin não pode ser mantido nesta pasta.`,
  dosyaEkle: "Adicionar arquivo",
  kopyalandi: (adlar) => `Copiado para a pasta da sessão: ${adlar}`,
  sirDosyasi: (ad) => `${ad} não foi copiado: arquivos com esse nome guardam chaves ou senhas.`,
  kopyalanamadi: (ad) => `Não foi possível copiar ${ad}.`,
  eklenemedi: "Não foi possível adicionar o arquivo.",
  okumaEngellendi: "Leitura bloqueada: fora da pasta temporária",
  yazmaEngellendi: "Gravação bloqueada: fora da pasta temporária",
  engelAciklama:
    "Uma sessão sem projeto só pode usar arquivos da sua pasta temporária. Você pode adicionar o arquivo à sessão ou abrir uma nova sessão no projeto.",
  onerilenler: "Sessões sugeridas",
  yerelGecmis: "do histórico local",
  neden: {
    message_waiting: "Sua mensagem não chegou ao agente",
    unfinished: "O turno foi interrompido",
    failed: "O último turno terminou com erro",
  },
  surdur: "Continuar",
  surdurAdi: (baslik) => `Continuar: ${baslik}`,
  yalnizYerel: "As sugestões vêm apenas do histórico de sessões deste computador; nada é enviado.",
};
