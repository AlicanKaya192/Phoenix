import type { SeslenmeMetinleri } from "./tr";

export const ptBR: SeslenmeMetinleri = {
  kime: "Quem chamar",
  onaGider: "Recebe a última resposta e o que você escrever",
  onunlaBaslar: "A conversa começa com ele",
  hazirDegil: (ad: string) =>
    `${ad} não está disponível agora. Você pode conectá-lo em Configurações › Contas e modelos.`,
  turSuruyor: "Espere este turno terminar para chamar outro agente.",
  eklerGitmez: "Imagens e arquivos não vão para outro agente. Remova-os e envie de novo.",
};
