import type { McpMetinleri } from "./tr";

const servidores = (n: number) => (n === 1 ? "1 servidor" : `${n} servidores`);
const ferramentas = (n: number) => (n === 1 ? "1 ferramenta" : `${n} ferramentas`);

export const ptBR: McpMetinleri = {
  sunucular: "Servidores",
  ozet: (n, acik) => `${servidores(n)} · ${acik} ${acik === 1 ? "ativado" : "ativados"}`,
  iceAktar: "Importar",
  sunucuEkle: "Adicionar servidor",
  sutunSunucu: "Servidor",
  sutunDurum: "Situação",
  sutunDeneme: "Último teste",
  sutunEylem: "Testar, ativar ou desativar",
  onayli: "aprovado",
  onaysiz: "não aprovado",
  denenmedi: "não testado",
  denenemez: "sem teste",
  cevapYok: (zaman) => `sem resposta · ${zaman}`,
  aracSayisi: (n, zaman) => `${ferramentas(n)} · ${zaman}`,
  dene: "Testar",
  deneAdi: (ad) => `${ad}: testar`,
  duzenleAdi: (ad) => `${ad}: editar`,
  degisti: "O comando mudou. Ele não roda até você aprovar de novo.",
  inceleVeOnayla: "Revisar e aprovar",
  degerYok: (adlar) => `Sem valor para ${adlar}. O servidor fica desativado até ter um.`,
  degeriGir: "Informar o valor",
  bos: "Nenhum servidor ainda",
  bosAciklama:
    "Até você adicionar ou importar um, nada roda e nenhum arquivo de configuração é lido.",

  hesapBagla: "Conectar conta",
  hesapBasligi: (ad) => `Conta ${ad}`,
  baglaAdi: (ad) => `Conectar sua conta ${ad}`,
  bagla: "Conectar",
  hesapAciklama:
    "A página de login do próprio serviço abre no seu navegador. O Phoenix nunca vê sua senha; a chave recebida fica no chaveiro deste computador e não é informada aos agentes.",
  hesapRiski:
    "O que o agente passa às ferramentas vai para esse serviço, e ele pode pedir tudo o que sua conta permite. Cada chamada passa pelas regras de permissão.",
  baskaHizmet: "Endereço MCP de outro serviço",
  girisBekleniyor: (ad) =>
    `Entre e autorize na página de ${ad} que abriu no navegador. Depois esta janela se fecha sozinha.`,
  sayfayiAc: "Abrir a página de novo",
  sayfadaDonus: "Você pode voltar ao Phoenix e fechar esta aba.",
  hesapBagli: "conta conectada",
  baglantiyiKes: "Desconectar",
  baglantiyiKesAdi: (ad) => `${ad}: desconectar a conta`,
  hesapBitti:
    "A sessão da conta terminou. Os agentes só voltam a usá-la quando você conectar de novo.",
  yenidenBagla: "Conectar de novo",

  neredeDurur: "Onde fica gravado",
  tanimlar: "Lista de servidores",
  tanimlarAciklama:
    "No registro criptografado do Phoenix. Os arquivos de configuração das CLIs não são alterados.",
  sirlar: "Segredos em variáveis de ambiente",
  sirlarAciklama: "Ficam nas chaves do sistema; ocultos na tela, nunca no registro.",
  herZamanAcik: "sempre ativado",
  not: "Toda chamada de ferramenta de um servidor passa pelas regras de permissão. Agentes não podem alterar a lista; se o comando, um parâmetro ou o nome de uma variável mudar, o servidor precisa de nova aprovação.",
  sonrakiOturum: "Mudanças na lista valem para novas sessões; as que estão rodando não mudam.",
  kimlereVerilir:
    "Os servidores ativados são dados às sessões do Claude, do Codex e do Gemini. Um endereço que precisa do valor de um cabeçalho é dado só ao Claude; aos outros seria preciso contar o próprio valor.",

  duzenleBaslik: (ad) => `Editar ${ad}`,
  ad: "Nome",
  ajan: "Agente",
  yalnizcaClaude: "Só Claude",
  komutYaDaAdres: "Comando ou endereço",
  komutYardimi:
    "Nenhum shell lê o comando: ~, $ e | são passados como estão. Coloque entre aspas um parâmetro com espaços.",
  degiskenler: "Variáveis de ambiente",
  basliklar: "Cabeçalhos",
  degiskenAdi: (sira) => `Nome da variável ${sira}`,
  degiskenDegeri: (sira) => `Valor da variável ${sira}`,
  kayitliDeger: "gravado, digite para trocar",
  degiskenEkle: "Adicionar variável",
  baslikEkle: "Adicionar cabeçalho",
  degiskeniCikar: (sira) => `Tirar a variável ${sira}`,
  degerYardimi:
    "Os valores vão para as chaves do sistema. Depois de salvos, não aparecem nem aqui.",
  tirnakAcik: "Faltou fechar as aspas.",
  onayDusecek:
    "Ao salvar, a aprovação cai e o servidor é desativado; você vai revisá-lo de novo ao ativar.",
  ekle: "Adicionar",
  kaydet: "Salvar",
  kaldir: "Remover",
  kaldirOnay: "Remover com os valores",
  kaldirAdi: (ad) => `Remover: ${ad}`,
  kaldirBasligi: (ad) => `Remover ${ad}?`,
  kaldirAciklama:
    "A conta vinculada e os valores guardados no Phoenix também são apagados. Os agentes não poderão mais usá-lo; você pode adicioná-lo de novo.",
  iptal: "Cancelar",
  kapat: "Fechar",

  onayBasligi: (ad) => `Ativar ${ad}?`,
  onayKomut:
    "Enquanto estiver ativado, novas sessões rodam este comando neste computador, com a sua conta:",
  onayAdres: "Enquanto estiver ativado, novas sessões se conectam a este endereço:",
  onayRiskKomut:
    "O programa pode acessar seus arquivos e a rede. O Phoenix pergunta sobre as chamadas de ferramentas, mas não consegue vigiar o programa em si.",
  onayRiskAdres: "O que o agente passa para as ferramentas vai para este endereço.",
  ortam: "Variáveis",
  gonderilenBasliklar: "Cabeçalhos",
  anahtarliktan: "valor das chaves do sistema",
  onaylaVeAc: "Aprovar e ativar",

  deneBasligi: (ad) => `Testar ${ad}`,
  deneMetni: "Este comando vai rodar agora neste computador, com a sua conta:",
  deneRiski:
    "Enquanto roda, o servidor pode acessar seus arquivos e a rede. Ele é encerrado assim que a lista de ferramentas chega.",
  calistir: "Rodar",
  calisiyor: "Rodando…",
  araclar: ferramentas,
  dahasiVar: "A lista continua; só o começo aparece.",
  aracYok: "O servidor respondeu, mas não oferece ferramentas.",
  aracNotu: "Os nomes e as descrições vieram do servidor.",

  iceAktarBasligi: "Importar servidores",
  okunuyor: "Lendo os arquivos…",
  dosyaYok: "O arquivo não existe.",
  dosyaOkunamadi: "Não foi possível ler o arquivo.",
  dosyadaSunucuYok: "Nenhum servidor no arquivo.",
  zatenEkli: "já adicionado",
  okunamayanTanim: "Usa uma configuração que o Phoenix não aceita (como $NAME, sse ou um login).",
  aktarinca: "Ao importar",
  aktarmaKurallari: [
    "O servidor chega desativado e não aprovado",
    "O comando completo aparece antes de rodar",
    "Os valores das variáveis são copiados para as chaves do sistema",
    "Os arquivos de origem não mudam",
  ],
  aktar: (n) => `Importar (${n})`,

  acilamadi: (adlar) =>
    `Servidor MCP não aberto: ${adlar}. A sessão continua sem as ferramentas dele.`,
  denetim: (n) => (n === 0 ? "Nenhum servidor MCP ativado" : `Servidores MCP ativados: ${n}`),
  ret: {
    unknown: "Este servidor não está mais na lista.",
    name_invalid:
      "O nome tem no máximo 32 caracteres: letras sem acento, números, hifens e sublinhados simples.",
    name_reserved: "Este nome é reservado. Escolha um que não comece com “phoenix”.",
    name_taken: "Já existe um servidor com este nome.",
    command_missing: "Escreva um comando ou um endereço.",
    command_not_absolute:
      "Informe só o nome do programa (como npx) ou o caminho completo. Um caminho relativo à pasta poderia rodar outro programa do projeto.",
    text_invalid: "O comando é longo demais ou tem uma quebra de linha ou um caractere invisível.",
    secret_in_text:
      "Parece haver uma senha ou chave no comando ou no endereço, onde qualquer um pode ver. Informe-a como variável.",
    address_not_allowed:
      "Só valem endereços que começam com https:// ou http://127.0.0.1, sem nome de usuário nem senha.",
    not_what_was_seen: "O servidor mudou enquanto você olhava. Veja de novo e tente outra vez.",
    vault_failed: "As chaves do sistema não aceitaram ou não entregaram o valor.",
    sign_in_not_offered: "Este endereço não oferece login com conta.",
    sign_in_needs_registration:
      "Este serviço só aceita aplicativos registrados nele antes; sua conta não pode ser conectada por aqui.",
    sign_in_unreachable:
      "Não foi possível alcançar o serviço. Verifique sua conexão e tente de novo.",
    sign_in_not_safe:
      "As informações de login do endereço não combinam entre si. Por não ser seguro, nada foi conectado.",
    sign_in_refused: "O login não foi autorizado.",
    sign_in_timed_out: "O login não terminou em dez minutos. Tente de novo.",
    sign_in_given_up: "O login foi cancelado.",
  },
  retAdli: {
    variable_invalid: (ad) => `“${ad}” não pode ser nome de variável ou de cabeçalho.`,
    variable_repeated: (ad) => `“${ad}” aparece duas vezes.`,
    value_invalid: (ad) =>
      `O valor de “${ad}” é longo demais ou tem um caractere que não pode ser usado.`,
    value_missing: (ad) => `“${ad}” não tem valor. O servidor não abre sem ele.`,
  },
  deneme: {
    program_not_found: "Programa não encontrado. Confira se está instalado e escrito corretamente.",
    argument_not_safe: (parametre) =>
      `Este programa é um script do Windows (.cmd ou .bat); o parâmetro “${parametre}” não pode ser passado a ele com segurança. Não foi executado.`,
    not_started: "Não foi possível iniciar o servidor.",
    ended: (kod) =>
      kod === null
        ? "O servidor fechou sem responder."
        : `O servidor fechou sem responder (código de saída ${kod}).`,
    timed_out: "O servidor não respondeu em um minuto e foi encerrado.",
    too_much_output: "O servidor escreveu demais e foi encerrado.",
    not_understood: "A resposta não é de um servidor MCP.",
    address_not_tried: "Servidores em um endereço não podem ser testados aqui.",
  },
};
