import type { IlerlemeMetinleri } from "./tr";

export const ptBR: IlerlemeMetinleri = {
  ilerleme: "Progresso",
  guncellendi: (saat) => `atualizado às ${saat}`,
  yerinde: "Este cartão é atualizado no lugar; não acrescenta mensagens.",
  durum: {
    done: "concluído",
    running: "em andamento",
    stopped: "ficou pela metade",
    pending: "aguardando",
  },
  dahaFazla: (sayi) => (sayi === 1 ? "mais 1 etapa" : `mais ${sayi} etapas`),
  ajanIcerigi: "conteúdo do agente",
  agYok: "sem rede",
  dosyaYok: "sem arquivos",
  izinYok: "sem permissões",
  sayfa: (baslik) => `${baslik}: página mostrada pelo agente`,
  yalitilmis:
    "Quadro isolado. O conteúdo são dados; ele não pode enviar mensagens ao aplicativo nem abrir janelas ou links.",
  engellendi: "O quadro quis abrir um link externo; ele não foi aberto.",
};
