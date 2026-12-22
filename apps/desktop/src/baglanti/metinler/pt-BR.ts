import type { BaglantiMetinleri } from "./tr";

export const ptBR: BaglantiMetinleri = {
  ilkBaslik: "Conecte um agente para começar",
  baslik: "Conecte um agente",
  kopukBaslik: "Nenhum agente está conectado agora",
  kopukAciklama:
    "Suas sessões continuam aqui. Quando um agente for conectado, você retoma de onde parou.",
  hazir: "Pronto",
  girisGerekli: "Login necessário",
  kuruluDegil: "Não instalado",
  desteklenmiyor: "Versão não compatível",
  denenmemis: "Versão não testada",
  pathteYok: "fora do PATH",
  girisYapildi: "login feito",
  hazirMetni: "Conectado. O uso aparece na barra lateral com a resposta à sua primeira mensagem.",
  girisMetni: (urun) =>
    `O login é feito na própria tela do ${urun}. Ao terminar, o cartão se atualiza sozinho.`,
  yokMetni:
    "Não encontrado neste computador. O Phoenix não o instala por conta própria; ele abre a página de instalação no navegador.",
  eskiMetni: (kurulu, enAz) =>
    `Instalada: ${kurulu}; mínima necessária: ${enAz}. Nenhuma sessão começa até a CLI ser atualizada.`,
  yeniMetni: (denenen) =>
    `A versão testada mais nova é ${denenen}. A conexão é feita; se chegar um pedido de permissão não reconhecido, a sessão para.`,
  basla: (ad) => `Começar com ${ad}`,
  nasilGuncellerim: "Como atualizar",
  uyariylaBaglan: "Conectar com aviso",
  yerTutucu: "Conecte um agente antes de escrever",
  ipucu: (proje) => `${proje} · permissões: perguntar sempre`,
  ajanBagliDegil: "Nenhum agente conectado",
  hazirYok: "0 prontos",
  bagliAjanYok: "nenhum agente conectado",
};
