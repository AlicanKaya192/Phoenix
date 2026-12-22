import type { YardimMetinleri } from "./tr";

export const ptBR: YardimMetinleri = {
  buNe: (ad) => `${ad}: o que isso significa`,
  neyiDegistirir: "O que muda",
  kabukKomutlari: {
    ne: "Os comandos que o agente executa no terminal, como testes, instalações e git.",
    degisen:
      '"Perguntar sempre" traz cada comando até você. "Não perguntar em comandos seguros" deixa passar os que só leem. "Não perguntar" só pergunta sobre os que parecem destrutivos; suas regras de proibição continuam valendo. Comandos que o Codex não pergunta ficam fora disso. As regras leem o texto do comando; não enxergam um comando que chega a um arquivo sem citar o nome dele.',
  },
  dosyaYazma: {
    ne: "Quando o agente cria ou altera um arquivo.",
    degisen:
      '"Perguntar sempre" traz cada alteração até você. "Livre dentro do projeto" deixa passar arquivos comuns do projeto; arquivos de fora, configurações e scripts continuam sendo perguntados.',
  },
  codexOnayi: {
    ne: "Quando o Codex consulta você antes de agir.",
    degisen:
      "Uma ação que ele não pergunta nunca chega ao Phoenix, e suas regras não valem ali. Uma escolha mais solta vale a partir da próxima mensagem; uma mais rígida interrompe na hora o trabalho em andamento.",
  },
  codexYazma: {
    ne: "Onde o Codex pode alterar arquivos.",
    degisen:
      'Com "Somente ler", alterações de arquivos são recusadas. "Gravar em qualquer lugar" abre também o que está fora do projeto.',
  },
  sikiModAdi: "Modo estrito",
  sikiMod: {
    ne: "O trabalho iniciado pelo telefone segue apenas as regras de permissão salvas no Phoenix.",
    degisen: "A lista de permissões do próprio agente não conta aqui. Não pode ser desativado.",
  },
};
