import type { PlanMetinleri } from "./tr";

const adimlar = (sayi: number) => (sayi === 1 ? "1 etapa" : `${sayi} etapas`);

export const ptBR: PlanMetinleri = {
  oncePlan: "Pedir um plano primeiro",
  planIsteme: "Parar de pedir plano",
  bekliyor: "Plano · aguardando aprovação",
  degisti: "O plano mudou e precisa de nova aprovação",
  onaylandi: "Plano aprovado",
  reddedildi: "Plano recusado",
  onaylanmadi: "Plano não aprovado",
  geriCekildi: "O plano não vale mais",
  adimSayisi: adimlar,
  oncekiGecersiz: "A aprovação anterior não vale mais.",
  degistirilemedi: "Não foi possível alterar o pedido de plano; ele continua como estava.",
  reddet: "Recusar",
  onayla: "Aprovar",
  yenidenOnayla: "Aprovar de novo",
  ozetKaydedilir: "Ao aprovar, um resumo do plano é salvo.",
  adimdanSonrasi: (no) => `Até a nova aprovação, a etapa ${no} e as seguintes não são executadas.`,
  kabuk:
    "A aprovação só permite gravar nos arquivos citados nas etapas. Comandos de shell não podem ser ligados a uma etapa: sem uma regra de permissão sua, todo comando que faz mais do que ler é perguntado a você, mesmo na configuração mais flexível.",
  dosyaYazmaz: "não grava arquivos",
  klasorunTamami: "a pasta inteira",
  onaylananOzet: (saat) => `Resumo aprovado · ${saat}`,
  isaret: { added: "adicionada", removed: "removida", finished: "concluída" },
  onayAyraci: (sayi) => `Plano aprovado · ${adimlar(sayi)} · resumo salvo`,
  adim: (no) => `Etapa ${no}`,
  adimBitti: (no) => `Etapa ${no} concluída`,
  onaysiz: "não aprovado, não executado",
  ac: "Abrir",
  kapat: "Fechar o plano",
  acik: "Aberto à direita",
  belge: {
    baslik: "Plano",
    adimlar: "Etapas",
    cikarilan: "Etapas retiradas",
    no: "Nº",
    adim: "Etapa",
    dosyalar: "Arquivos",
    durum: "Situação",
  },
  ipucu: {
    isteniyor: (proje) =>
      `${proje} · um plano é pedido primeiro · etapas não aprovadas não são executadas`,
    izliyor: (proje) =>
      `${proje} · ligado ao plano da sessão principal · etapas não aprovadas não são executadas`,
    bekliyor: (proje) =>
      `${proje} · plano aguardando aprovação · etapas não aprovadas não são executadas`,
    yeniden: (proje) =>
      `${proje} · plano aguardando nova aprovação · etapas não aprovadas não são executadas`,
  },
};
