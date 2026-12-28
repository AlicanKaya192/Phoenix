import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string, cogul: string): string {
  return `${sayi} ${sayi === 1 ? tekil : cogul}`;
}

export const ptBR: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "Fechado aos agentes",
    aciklama: "Tudo isto começa fechado. Mesmo depois de aberto, o agente pergunta toda vez.",
    soru: "Abrir isto aos agentes?",
    ac: "Abrir",
    acikDurumu: "aberto aos agentes",
    turler: {
      terminals: {
        ad: "Terminais",
        acarsa: "O agente pode executar comandos ali sem ser barrado pelas suas regras de comando.",
      },
      file_explorer: {
        ad: "Explorador de Arquivos",
        acarsa: "O agente pode abrir, mover e apagar qualquer arquivo do seu computador por ali.",
      },
      system_settings: {
        ad: "Configurações do sistema",
        acarsa:
          "O agente pode mudar as configurações do Windows, o registro e o Gerenciador de Tarefas, e ver o que o Windows pergunta a você.",
      },
      password_managers: {
        ad: "Gerenciadores de senhas",
        acarsa: "O agente pode ler as senhas que aparecem na tela.",
      },
      other_agents: {
        ad: "Outros apps de IA",
        acarsa: "O agente pode dar permissão a um agente de lá no seu lugar.",
      },
      phoenix: {
        ad: "O próprio Phoenix",
        acarsa:
          "O agente pode aprovar os próprios cartões de permissão e danificar as configurações e os chats do Phoenix.",
      },
      sign_in_files: {
        ad: "Arquivos de login dos agentes",
        acarsa: "O agente pode ler os dados de login das suas contas Claude, Codex e Gemini.",
      },
      password_fields: {
        ad: "Campos de senha",
        acarsa:
          "O agente pode escrever em campos de senha de outros programas. O que ele escreve aparece no registro do chat.",
      },
      system_keys: {
        ad: "Atalhos do sistema",
        acarsa:
          "O agente pode mudar com Alt+Tab ou Ctrl+Shift+Esc para um programa que você não permitiu.",
      },
    },
  },
  yineDeSor: "Perguntar mesmo assim",
  sirDosyasi: "Antes de ler arquivos de chaves e senhas",
  sirDosyasiAciklama:
    "Arquivos como .env, .npmrc e *.pem. Com isto desligado, os agentes leem sem perguntar e o conteúdo vai para o modelo.",
  sesleZarar: "Antes de excluir, pagar ou enviar o que você pediu por voz",
  sesleZararAciklama:
    "Com isto desligado, o que você pede por voz é feito neste computador sem perguntar, mesmo que não possa ser desfeito.",
  sesleArama: "Pesquisas na web em um chat por voz",
  sesleAramaAciklama:
    "O próprio Phoenix não pergunta. Com isto desligado, um hook que você adicionou ao programa do agente também não pergunta.",
  kayitliIzinler: "Permissões salvas",
  kapaliGelir: "Permissões salvas · desativadas por padrão",
  kaydetmeyeIzinVer: "Permitir salvar uma regra pelo cartão de permissão",
  kaydetmeyeIzinVerAciklama: "As regras salvas executam os comandos correspondentes sem perguntar.",
  kayitliIzin: (sayi) => adet(sayi, "permissão salva", "permissões salvas"),
  ornekNotu: "exemplo: com a chave ligada",
  uygulanmiyor: "chave desligada: não se aplicam agora",
  kalip: "Padrão",
  arac: "Ferramenta",
  proje: "Projeto",
  sure: "Tempo restante",
  kabuk: "Shell",
  saatKaldi: (saat) => `faltam ${saat} h`,
  dakikaKaldi: (dakika) => `faltam ${dakika} min`,
  kaldir: "Remover",
  izniKaldir: (kalip) => `Remover: ${kalip}`,
  kayitNotu:
    "Uma permissão salva vale só para o projeto, a ferramenta e o padrão de entrada dela, e expira. Ela nunca passa por cima de comandos destrutivos nem de regras de proibição.",
  kayitlarOkunamadi: "Não foi possível ler as permissões salvas",
  izinKaldirilamadi: "Não foi possível remover a permissão",

  guvenlikDenetimi: "Verificação de segurança",
  henuzDenetlenmedi: "Ainda não verificado",
  sonDenetim: (zaman) => `Última verificação: ${zaman}`,
  simdiDenetle: "Verificar agora",
  denetlenemedi: "Não foi possível verificar",
  madde: (sayi) => adet(sayi, "item", "itens"),
  uyari: (sayi) => adet(sayi, "aviso", "avisos"),
  ayarGevsetildi: (sayi) => adet(sayi, "configuração afrouxada", "configurações afrouxadas"),
  yalnizBuBilgisayar: "O núcleo escuta apenas em 127.0.0.1",
  baskalariErisebilir: "O núcleo escuta em um endereço que outros computadores alcançam",
  kayitSifreli: "O registro está criptografado",
  kayitSifresiz: "O registro não está criptografado",
  kayitBakilamadi: "Não foi possível ver se o registro está criptografado",
  klasorKapali: "A pasta de regras e registros está fechada aos agentes",
  klasorKapaliAyrinti: "chamadas que citam a pasta são recusadas",
  klasorAcik: "A pasta de regras e registros está aberta aos agentes",
  acik: "ativadas",
  kapali: "desativadas",
  yeniKurulumdaki: "como em uma instalação nova",
  dahaSiki: "mais rígida que em uma instalação nova",
  gevsetildi: "afrouxada",
  baziIslemlerSorulmaz: "algumas ações são executadas sem perguntar",
  hicbirIslemSorulmaz: "nenhuma ação é perguntada",
  gecerliIzin: (sayi) => adet(sayi, "permissão válida", "permissões válidas"),
  uygulanmayanIzin: (sayi) => adet(sayi, "salva, não aplicada", "salvas, não aplicadas"),
  yedekAnahtari: "Chave dos backups",
  anahtarAktarilmadi: "nunca exportada",
  anahtarAktarildi: (zaman) => `exportada: ${zaman}`,
  ayaraGit: "Ir para a configuração",
  denetimNotu:
    "A verificação só lê; o resultado fica nesta tela. Uma configuração conta como afrouxada quando pergunta menos que em uma instalação nova.",

  tanilamaPaketi: "Pacote de diagnóstico",
  tanilamaAciklama:
    "Cria um arquivo para relatar um problema. Ele não é enviado a lugar nenhum; revise antes de compartilhar.",
  paketiOlustur: "Criar pacote",
  sonBirSaat:
    "Eventos da última hora · só tipo, horário, nome da ferramenta, decisão e indicação de erro",
  surumVeAyarlar: "Versões e resumo das configurações",
  paketteYok: "Suas mensagens, comandos, caminhos e conteúdo de arquivos: não estão no pacote",
  paketKaydedildi: "Pacote salvo.",
  paketKaydedilemedi: "Não foi possível salvar o pacote",
};
