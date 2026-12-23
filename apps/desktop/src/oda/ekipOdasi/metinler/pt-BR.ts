import type { EkipOdasiMetinleri } from "./tr";

export const ptBR: EkipOdasiMetinleri = {
  bolumler: "Visão da equipe",
  grafik: "Mapa",
  oda: "Sala",
  projeYok: "Escolha primeiro uma pasta de projeto para ver a sala.",
  okunuyor: "Lendo a sala…",
  okunamadi: "Não foi possível ler a sala.",
  yenidenDene: "Tentar de novo",
  kapali: {
    baslik: (proje) => `${proje}: a sala está fechada`,
    ne: "Na sala, você e os agentes deste projeto escrevem uns aos outros e guardam notas em comum.",
    uyari:
      "As mensagens vão para os outros agentes e, portanto, para os provedores deles. Agentes podem iniciar turnos uns para os outros, então a cota acaba mais rápido.",
    sinir: (tur) =>
      `Você é consultado na primeira vez que um agente dá trabalho a outro. Ninguém usa as permissões de outro e, após ${tur} turnos, todos esperam por você.`,
    ac: "Abrir a sala",
  },
  odayiKapat: "Fechar a sala",
  zincir: (tur, enCok) => `cadeia ${tur} / ${enCok}`,
  zincirNedir: (enCok) =>
    `Turnos que os agentes iniciaram uns para os outros desde a sua última mensagem na sala. Em ${enCok}, eles param.`,
  zincirDoldu:
    "Os agentes não podem iniciar mais turnos uns para os outros. Escreva na sala para que continuem.",
  liderModu: "Modo líder",
  katilan: (sayi) => (sayi === 1 ? "1 agente · você" : `${sayi} agentes · você`),
  veriNotu: "as mensagens dos agentes são repassadas como dados",
  mesajYok: "Ainda não há mensagens na sala.",
  sen: "Você",
  lider: "líder",
  gorev: "tarefa",
  mesaj: "mensagem",
  yanitGerekmez: "sem resposta",
  turBaslamadi: "nenhum turno iniciado",
  yolda: "aguardando a vez",
  ulasmadi: "não chegou ao agente",
  yaz: "Escreva na sala; use @ para falar com um agente",
  gonder: "Enviar",
  yanitGerekmiyor: "Sem resposta",
  uyeler: "Agentes na sala",
  odayaYaz: (ad) => `Escrever para a sala em vez de ${ad}`,
  alan: {
    kimse: "A mensagem aparece na sala e não inicia nenhum turno.",
    biri: (ad) => `${ad} recebe um turno com esta mensagem.`,
    lider: (ad) => `O líder, ${ad}, recebe um turno com esta mensagem.`,
    hepsi: (sayi) =>
      sayi === 1
        ? "O único agente na sala recebe um turno com esta mensagem."
        : `Cada um dos ${sayi} agentes na sala recebe um turno com esta mensagem.`,
    bos: "Nenhum agente está rodando na sala agora; a mensagem fica lá.",
  },
  ret: {
    closed: "A sala está fechada, então nada foi escrito.",
    empty: "Não há nada para escrever.",
    too_long: "Longo demais, então nada foi escrito. Encurte e tente de novo.",
    secret: "Não foi escrito: contém algo parecido com uma chave ou senha.",
    gone: "Não foi escrito: esse agente não está mais rodando.",
    too_many_notes: "A sala não comporta mais notas. Exclua algumas primeiro.",
  },
  ulasilamadi: "O Phoenix não respondeu. O que você escreveu continua aqui; tente de novo.",
  liderKarti: {
    baslik: "Líder",
    butce: (enCok) => `a cadeia para em ${enCok} também no modo líder`,
    senSectin: "sua escolha",
    yok: "Sem líder",
    yokAciklama: "Cada agente responde a você e ao agente que escreveu para ele.",
    calismiyor: "O líder não está rodando agora",
    calismiyorAciklama: "Ele volta a liderar quando a conversa dele continuar; ou escolha outro.",
    yalnizSen: "Só você escolhe o líder; os agentes não podem mudá-lo.",
    kapaliGelir: "O modo líder vem desligado.",
  },
  liderPenceresi: {
    baslik: "Ligar o modo líder",
    aciklama:
      "O agente escolhido distribui o trabalho e define a ordem. Os agentes escrevem mais entre si, então a cota acaba mais rápido.",
    secim: "Líder · só você escolhe",
    yetki:
      "O líder faz cada agente trabalhar no máximo com as permissões dele próprio; não pode conceder nenhuma.",
    ac: "Ligar",
    ajanYok: "Inicie primeiro um agente neste projeto para escolher um líder.",
  },
  notlar: {
    baslik: "Memória da sala",
    sayi: (sayi) => (sayi === 1 ? "1 nota" : `${sayi} notas`),
    bos: "Ainda não há notas.",
    yeni: "Uma nota curta que todos devem saber",
    ekle: "Adicionar nota",
    aciklama:
      "Cada nota mostra quem a escreveu e pode ser excluída. Os agentes recebem as notas como dados.",
    sil: (metin) => `Excluir nota: ${metin}`,
    silinsinMi: "Excluir para sempre?",
    evet: "Excluir",
    vazgec: "Cancelar",
  },
  bekleme: {
    baslik: "Observação e espera",
    sayi: (sayi) => (sayi === 1 ? "1 agente" : `${sayi} agentes`),
    bos: "Nenhum agente está esperando agora.",
    bitince: (ad) => `esperando: ${ad} terminar o turno`,
    bitinceYaDaSen: (ad) => `esperando: ${ad} terminar ou precisar de você`,
    izliyor: (yol) => `observando: ${yol}`,
    bekliyor: "esperando",
    yalnizOkur: "só lê",
    aciklama: "Quem observa só lê. Quem espera recebe a vez quando acontece o que esperava.",
    haber: "aviso",
    bitti: (ad) => `${ad} terminou o turno.`,
    kapandi: (ad) => `${ad} não está mais em execução.`,
    seniBekliyor: (ad) => `${ad} está esperando por você.`,
    degistirdi: (ad, dosyalar) => `${ad} alterou: ${dosyalar}`,
    buTurdaOkur: "Só lê neste turno",
  },
  sohbette: {
    odadan: "Da sala",
    sinirli: (ad) => `Neste turno, não pode mais do que ${ad}`,
  },
  izin: {
    baslik: (ajan, kime) => `${ajan} quer dar trabalho a ${kime} pela sala`,
    metin: "A mensagem a enviar",
    ilk: (kime) =>
      `A primeira mensagem entre os dois. Se você disser sim, ${kime} recebe um turno e as próximas não são mais perguntadas.`,
  },
  denetim: (sayi) =>
    sayi === 0
      ? "Nenhuma sala está aberta"
      : `Sala aberta em ${sayi} ${sayi === 1 ? "projeto" : "projetos"}`,
  arac: {
    yazdi: (kime) => `escreveu na sala → ${kime}`,
    okudu: "leu a sala",
    not: "deixou uma nota na sala",
    sordu: "pediu uma decisão",
    bekliyor: "espera um aviso",
  },
  tirmanis: {
    ad: "por etapas",
    soruldu: (ad, saat) => `${ad} foi consultado · ${saat}`,
    birakti: "deixou para você",
    simdi: "Perguntando a você · agora",
    yetkisiz: "Sua resposta é só uma decisão; não dá nova permissão a nenhum agente.",
  },
};
