import type { SecimMetinleri } from "./tr";

export const ptBR: SecimMetinleri = {
  menu: "Agente e modelo",
  hazir: "pronto",
  denenmemis: "pronto · versão não testada",
  giris: "login necessário",
  kuruluDegil: "não instalado",
  surumEski: "versão não suportada",
  model: (n) => (n === 1 ? `${n} modelo` : `${n} modelos`),
  varsayilan: "padrão",
  varsayilanModel: "Modelo padrão",
  kendisiSecer: (cli) => `O ${cli} escolhe`,
  cipVarsayilan: (ajan) => `${ajan} · modelo padrão`,
  yenile: "Atualizar a lista",
  yukleniyor: (cli) => `O ${cli} está enviando a lista de modelos`,
  listeYok: "sem lista",
  alinamadi: "Não foi possível obter a lista de modelos",
  alinamadiAciklama: (cli) => `O ${cli} não enviou a lista. Você pode começar com o modelo padrão.`,
  gez: "navegar",
  sutun: "agente / modelo",
  sec: "selecionar",
  kapat: "fechar",
};
