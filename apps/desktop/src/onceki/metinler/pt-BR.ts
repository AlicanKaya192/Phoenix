import type { OncekiMetinleri } from "./tr";

export const ptBR: OncekiMetinleri = {
  sordu: "Consultou sessões anteriores",
  saltOkur: "somente leitura",
  bulunamadi: "Nenhuma outra sessão contém essas palavras.",
  veri: "Texto de uma sessão anterior · dados",
  maskelendi: (n) => `segredos mascarados: ${n}`,
  maske: "mascarado",
  sen: "escrito por você",
  arac: "consultou sessões anteriores",
  ayar: "Agentes podem consultar sessões anteriores",
  ayarAciklama:
    "Um agente lê trechos curtos das outras sessões do mesmo projeto. O trecho vai para o provedor do agente que consulta, mesmo que a conversa tenha sido com outro provedor. Os segredos são mascarados.",
  denetim: "sessões anteriores abertas",
};
