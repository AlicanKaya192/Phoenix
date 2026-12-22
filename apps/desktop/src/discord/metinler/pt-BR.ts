import type { DiscordMetinleri } from "./tr";

export const ptBR: DiscordMetinleri = {
  goster: "Mostrar no Discord",
  gosterAciklama:
    "Com o Discord aberto, seu perfil mostra que você usa o Phoenix e quantos agentes estão trabalhando. Nomes de projetos e mensagens não são enviados.",
  calisan: (sayi) => (sayi === 1 ? "1 agente trabalhando" : `${sayi} agentes trabalhando`),
  bosta: "Agentes ociosos",
};
