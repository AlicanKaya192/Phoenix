import type { BitisMetinleri } from "./tr";

export const ptBR: BitisMetinleri = {
  baslik: "Aviso de conclusão",
  ayar: "Avisar um endereço quando uma execução terminar",
  aciklama:
    "Depois de cada execução, uma pequena mensagem vai para o endereço que você informar, para um serviço seu, como notificações no celular ou automação da casa.",
  adresYok: "Salve um endereço primeiro.",
  adres: "Endereço",
  adresAciklama: "Para onde vai a mensagem. Somente https.",
  yer: "https://exemplo.example/phoenix",
  kaydet: "Salvar",
  degistir: "Alterar",
  vazgec: "Cancelar",
  kaldir: "Remover",
  gonderilen: "O que é enviado",
  not: "Nada do que foi escrito é enviado. Redirecionamentos não são seguidos e endereços da rede interna são recusados. O endereço fica no cofre de credenciais do sistema e não é mostrado de novo.",
  dene: "Enviar um teste",
  degismedi: "O aviso de conclusão não mudou",
  okunamadi: "Não foi possível ler o aviso de conclusão",
  politika: "A política desativa o aviso de conclusão.",
  sonuclar: {
    delivered: "entregue",
    redirected: "o servidor redirecionou para outro endereço, que não foi seguido",
    not_found: "o endereço não foi encontrado",
    inner_network: "o endereço leva à rede interna; nada foi enviado",
    unreachable: "sem resposta",
    address_lost: "o endereço não pôde ser lido do cofre de credenciais; salve de novo",
  },
  kabulEdilmedi: (kod) => `o servidor não aceitou (HTTP ${kod})`,
  son: (sonuc, zaman) => `Última mensagem: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "O arquivo de política deste computador não permite isso.",
    vault_failed: "O cofre de credenciais do sistema operacional não respondeu.",
    no_address: "Salve um endereço primeiro.",
    not_https: "O endereço precisa começar com https://.",
    not_understood: "Isto não é um endereço da web ou contém um caractere não permitido.",
    inner_network:
      "Este endereço é da rede interna ou deste computador. Só são aceitos endereços da internet.",
  },
};
