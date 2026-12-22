import type { YerelMetinleri } from "./tr";

const modelos = (n: number) => (n === 1 ? "1 modelo" : `${n} modelos`);

export const ptBR: YerelMetinleri = {
  ad: "Local",
  urun: "Modelos locais",
  burada: "Neste computador",
  acikModel: (n) => (n === 1 ? "1 modelo ativado" : `${n} modelos ativados`),
  kotaYok: "sem cota",
  modelVeSunucu: (n, sunucular) => `${modelos(n)} · ${sunucular}`,
  bulunamadiKisa: "nenhum modelo encontrado",
  kapaliKisa: "busca desativada",
  acikYokKisa: "nenhum modelo ativado",
  araniyor: "procurando",
  bulunamadi: "Nenhum modelo local encontrado",
  bulunamadiAciklama:
    "O Phoenix procura só neste computador (127.0.0.1): Ollama, LM Studio, llama.cpp, vLLM e Jan. Inicie o servidor e procure de novo.",
  kapali: "A busca por modelos locais está desativada",
  kapaliDurum: "Desativada",
  kapaliAciklama:
    "Nenhum servidor foi consultado ainda. Quando ativada, a busca consulta só os servidores deste computador (127.0.0.1).",
  ara: "Procurar modelos locais",
  acikYok: "Nenhum modelo local está ativado",
  acikYokAciklama: (n) =>
    `${n === 1 ? "1 modelo encontrado" : `${n} modelos encontrados`}. Ative o que você quer usar; nada é enviado a um modelo que você não ativou.`,
  modelSec: "Escolher modelo",
  bulundu: (n) => (n === 1 ? "1 modelo encontrado" : `${n} modelos encontrados`),
  kartBulunamadi:
    "Nem o Ollama nem o LM Studio está em execução. Só os servidores deste computador são consultados.",
  hazirMetni:
    "O Phoenix envia o que você escreve só ao servidor deste computador. O modelo apenas conversa, sem ferramentas.",
  basla: "Começar com um modelo local",
  ipucu: (proje) => `${proje} · só conversa, sem ferramentas · Enter envia`,
  kullanilamiyor: "Este modelo local não está ativado. Você pode ativá-lo em Contas e modelos.",
  ucretsiz: "Modelos locais são gratuitos",
  bildirimler: {
    server_unreachable:
      "O servidor do modelo não responde. Inicie-o e envie sua mensagem de novo; a sessão continua aberta.",
    model_missing: "O servidor está em execução, mas não oferece mais este modelo.",
    refused: "O servidor recusou o pedido. Talvez o modelo não caiba na memória.",
    cut_short: "A conexão caiu antes do fim da resposta; o que chegou está acima.",
    unreadable: "O servidor enviou algo ilegível; a resposta foi interrompida aqui.",
    empty: "O modelo deu uma resposta vazia.",
    length_limit: "A resposta foi cortada no limite de tamanho. Você pode pedir que continue.",
    context_full: "Esta mensagem sozinha é longa demais para o modelo. Encurte-a e envie de novo.",
    history_shortened:
      "A conversa não coube no modelo; as mensagens mais antigas não entraram nesta resposta.",
    tool_call_ignored:
      "O modelo quis usar uma ferramenta. Modelos locais não podem; nada foi executado.",
  },
};
