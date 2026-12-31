import type { PolitikaMetinleri } from "./tr";

export const ptBR: PolitikaMetinleri = {
  etkin: "Há um arquivo de política em vigor",
  etkinAciklama:
    "Ajustes bloqueados não podem ser afrouxados pela janela, por um agente nem pelo telefone.",
  okunamadi: "Não foi possível ler o arquivo de política",
  okunamadiAciklama:
    "O Phoenix abriu com os padrões mais rígidos. Estes ajustes ficam bloqueados até o arquivo ser corrigido.",
  yenidenOku: "Ler de novo",
  satir: (sayi) => `linha ${sayi}`,
  sorunlar: {
    place_unknown: "o sistema não informou o lugar do arquivo",
    not_a_file: "aqui há uma pasta ou um link, não um arquivo",
    too_large: "o arquivo é grande demais",
    unreadable: "o sistema não permitiu a leitura do arquivo",
    not_text: "o arquivo não é texto UTF-8",
    syntax: "o JSON está escrito com erro",
    version_unknown: "o número da versão falta ou não é conhecido",
    key_unknown: "uma chave desconhecida",
    key_repeated: "a mesma chave aparece duas vezes",
    value_unknown: "um valor desconhecido",
  },

  enSiki: "O padrão mais rígido.",
  enYuksekMod: (ad) => `A política vai no máximo até "${ad}".`,
  enCok: (ad) => `A política permite no máximo "${ad}".`,
  izinVermez: (ad) => `A política não permite "${ad}".`,
  yalnizBunlar: "A política permite só estes provedores.",
  hicbiri: "A política não permite nenhum provedor.",
  kapatir: {
    mcp: "A política desliga os servidores MCP.",
    tasima: "A política não deixa outro agente continuar uma conversa.",
    vault: "A política fecha o vault para os agentes.",
    kayit: "A política desliga o registro de permissões.",
    yerel: "A política não permite modelos locais.",
    uzak: "A política desliga o acesso remoto.",
    tetikleyici: "A política desliga os gatilhos.",
    rutin: "A política desliga as rotinas.",
    eklenti: "A política desliga as extensões.",
    bilgisayar: "A política desliga o uso do computador.",
  },
  izinVerir: "A política permite.",
  izinVerirMcp: "A política permite; só servidores aprovados funcionam.",

  izinliSaglayicilar: "Provedores permitidos",
  yuzeyler: "O que a política abrange",
  uzakErisim: "Acesso remoto",
  rutinler: "Rotinas",
  sohbetTasima: "Continuar com outro agente",
  vaultAjanlara: "Abertura do vault aos agentes",
  not: "Só quem edita o arquivo pode mudar a política. O Phoenix não escreve nele e recusa as chamadas de agentes que o citam.",

  ajanDurumu: "não permitido pela política",
  ajanBaslik: (urun) => `${urun} não pode ser usado`,
  ajanAciklama: "O arquivo de política deste computador não permite este provedor.",
  reddedildi: "O arquivo de política deste computador não permite isso.",

  denetim: {
    yok: "Não há arquivo de política",
    yokAyrinti: "só você decide os ajustes",
    etkinAyrinti: "ele limita até onde os ajustes vão",
    bozukAyrinti: "valem os padrões mais rígidos",
    korunuyor: "Esta conta não pode alterar o arquivo de política",
    korunmuyor: "Esta conta pode alterar o arquivo de política",
    korunmuyorAyrinti:
      "os agentes também usam esta conta; o Phoenix não vê um caminho escondido, quem protege mesmo o arquivo é a permissão do sistema operacional",
    bakilamadi: "Não foi possível verificar a permissão do arquivo de política",
  },
};
