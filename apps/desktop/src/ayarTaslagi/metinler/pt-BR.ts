import type { TaslakMetinleri } from "./tr";

export const ptBR: TaslakMetinleri = {
  baslik: "Rascunho de configurações",
  uygulanamaz: "Este rascunho não pode ser aplicado",
  hal: {
    acik: "não aplicado",
    eskidi: "substituído por um mais novo",
    saved: "salvo",
    dismissed: "cancelado",
    undone: "desfeito",
  },
  fark: "alteração",
  zatenBoyle: "já está assim",
  uymuyor: "valor não permitido",
  listeninDisinda: "fora da lista",
  degistirmez: "não muda por rascunho",
  izinlerKapali:
    "Um rascunho não pode mudar as configurações de segurança e permissão; você mesmo as muda em Configurações.",
  digerleriKapali:
    "Um rascunho só pode mudar a aparência; o restante você mesmo muda em Configurações.",
  listeDisi:
    "Um rascunho só pode mudar as configurações de aparência da sua lista. Cartões de permissão, avisos, hooks, MCP, rotinas e a política ficam fora dela.",
  degerUymuyor: "O valor sugerido está fora dos limites desta configuração.",
  degismez: "Nenhuma configuração muda até você salvar.",
  geriAlinca: "Ao desfazer, as configurações voltam aos valores de antes deste rascunho.",
  geriAl: "Desfazer",
  kapat: "Fechar",
  olmadi:
    "Não deu certo: o rascunho pode ter mudado ou sido fechado. Nenhuma configuração foi alterada.",
  alanlar: {
    permission_cards: "Cartões de permissão",
    policy_file: "Arquivo de política",
    hooks: "Hook",
    mcp_servers: "Servidores MCP",
    routines: "Rotina",
    vault: "Cofre",
    accounts: "Contas",
    sounds: "Sons",
    language: "Idioma",
  },
};
