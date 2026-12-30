import type { YedekMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("pt-BR");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;

export const ptBR: YedekMetinleri = {
  goruntuler: "Snapshots",
  sonYedek: (zaman) => `Último backup: ${zaman}`,
  yedekYok: "Nenhum backup ainda",
  toplam: (sayi, boyut) => `${adet(sayi, "backup", "backups")}, ${boyut}`,
  oturum: (sayi) => adet(sayi, "sessão", "sessões"),
  simdiYedekle: "Fazer backup agora",
  yedekleniyor: "Fazendo backup…",
  bakiliyor: "Olhando os backups…",
  yenidenDene: "Tentar de novo",
  bos: "Escolha uma pasta e clique em “Fazer backup agora”; os backups aparecem aqui.",
  temiz: "limpo",
  taramaTemiz: "Nenhum segredo encontrado",
  taranmadi: "não verificado",
  taramaKapaliydi: "Feito com a busca de segredos desativada",
  sifresiz: "sem criptografia",
  yazilmadi: "não gravado",
  yazilmadiNeden: (yer) => `Não gravado · segredos em ${adet(yer, "lugar", "lugares")}`,
  acilmiyor: "não abre",
  oncekiDurum: "Estado antes de uma restauração",
  bulguyuGor: "Ver onde",
  geriYukle: "Restaurar",

  hedefGrubu: "Destino do backup",
  klasor: "Pasta",
  klasorAciklama: "Os backups são gravados só aqui. O Phoenix nunca apaga os antigos.",
  klasorYok: "Não escolhida. Nada é gravado enquanto você não escolher uma pasta.",
  klasorSec: "Escolher pasta",
  klasoruDegistir: (yol) => `Trocar a pasta: ${yol}`,
  uzakGonder: "Enviar a um repositório remoto",
  uzakAciklama:
    "Cada novo backup criptografado também vai para o repositório git que você escolher. Nada é sobrescrito.",
  uzakUyari: "Se ligado, o backup criptografado sai deste computador a cada execução.",
  depoAdresi: "Endereço do repositório",
  depoAciklama:
    "Um endereço https:// ou SSH. O git deste computador faz o login; não escreva a senha aqui.",
  adresiKaydet: "Salvar endereço",
  sonGonderim: (zaman: string) => `Último envio: ${zaman}.`,
  adresSorunu: {
    not_an_address: "Isto não é um endereço de repositório. Escreva como https://… ou git@…:….",
    holds_sign_in: "O endereço contém nome de usuário ou senha. Retire-os; o git faz o login.",
  },
  gonderimSorunu: {
    off: "O envio está desligado ou não há endereço de repositório.",
    gone: "O backup não está mais lá.",
    unencrypted:
      "Um backup sem criptografia não é enviado. Ligue a criptografia e faça o backup de novo.",
    no_git: "Nenhum git foi encontrado neste computador.",
    not_taken:
      "O repositório não respondeu ou não aceitou o backup. Verifique o endereço, o login do git e o limite de tamanho de arquivo do repositório.",
  },
  gonderiliyor: "Enviando ao repositório…",
  gonderildi: (dal: string) => `Backup gravado e enviado ao repositório: ${dal}`,
  gonderilemedi: "O backup foi gravado, mas não enviado",
  adresKaydedilemedi: "O endereço do repositório não foi salvo",

  koruma: "Proteção",
  sirTaramasi: "Busca de segredos",
  sirAciklama: "Um backup com segredo não é gravado; você vê onde ele está, não o que ele diz.",
  sifreleme: "Criptografia",
  sifrelemeAciklama:
    "Só a chave deste computador abre o backup. Desativado, quem tiver o arquivo pode lê-lo.",
  baskaBilgisayar: "Restaurar em outro computador",
  baskaAciklama:
    "Exporte a chave e guarde-a separada do backup. A restauração pede a pasta do backup e esta chave.",
  anahtarAktar: "Exportar chave",
  aktarildi: (zaman) => `Última exportação: ${zaman}.`,

  icerik: "O que há no backup",
  girenler: "Entra",
  girenListesi: [
    "O registro de todas as sessões",
    "Configurações e regras de permissão",
    "Seus agentes e as regras que você escreveu",
  ],
  girmeyenler: "Não entra",
  girmeyenListesi: [
    "Valores do chaveiro e arquivos de login das CLIs",
    "Arquivos dos projetos e pontos de controle",
    "Notas do vault: ficam na própria pasta; faça backup dela à parte",
    "Idioma, aparência, atalhos, imagem de fundo e toque",
  ],

  yer: {
    missing: "A pasta não está lá. Se estiver em um pen drive, conecte-o, ou escolha outra pasta.",
    phoenix_data:
      "Esta é a pasta do próprio Phoenix. Se o registro quebrar, o backup vai junto; escolha outro lugar.",
    git_folder: "Não se grava backup dentro da pasta .git de um projeto. Escolha outra pasta.",
    vault: "Isto fica dentro do vault, que guarda só notas. Escolha outra pasta.",
    holds_key:
      "Há uma chave exportada nesta pasta. O backup e a chave não devem ficar no mesmo lugar.",
    holds_backups: "Há backups nesta pasta. A chave não é gravada junto deles.",
    project: "Agentes trabalham neste projeto e poderiam ler a chave. Escolha outra pasta.",
    unwritable: "Não foi possível gravar na pasta. Ela pode estar cheia ou protegida.",
  },
  sorun: {
    gone: "O backup ou a pasta dele não está mais lá.",
    other_key:
      "A chave usada não abre este backup. Ele foi feito com outra chave, ou o arquivo mudou.",
    not_a_key_file: "O arquivo escolhido não é uma chave do Phoenix.",
    newer: "Foi feito por um Phoenix mais novo. Atualize o Phoenix primeiro.",
    damaged: "O arquivo está danificado ou foi alterado depois. Ele não será restaurado.",
  },
  parca: {
    permissions: "Permissões",
    kept_answers: "Permissões salvas",
    agent_limits: "Agentes ao mesmo tempo",
    agents: "Agentes",
    guidelines: "Regras",
    workspace: "Configurações de sessão",
    local_models: "Modelos locais",
    model_routing: "Regras de escolha do modelo",
    mcp_servers: "Servidores MCP",
    routines: "Tarefas agendadas",
    vault: "Configurações do vault",
    memory: "Memória",
    session_list: "Lista de sessões",
    task_boards: "Cartões de tarefas",
    rooms: "Mensagens e notas das salas",
    other: "Outras configurações",
  },
  kapanan: {
    shell_commands: () => "Rodar comandos de shell sem perguntar",
    file_changes: () => "Alterar arquivos sem perguntar",
    codex: () => "Permissões afrouxadas do Codex",
    allow_rules: (sayi) =>
      adet(sayi, "regra de comando que permite", "regras de comando que permitem"),
    keeping_answers: () => "Salvar regras pelo cartão de permissão",
    computer: () => "Agentes usando o computador",
    secret_files: () => "Ler arquivos de chaves e senhas sem perguntar",
    kept_closed: (sayi) =>
      adet(sayi, "proibição aberta aos agentes", "proibições abertas aos agentes"),
    spoken_harm: () => "Fazer sem perguntar o que foi pedido por voz, mesmo sem volta",
    spoken_search: () => "Pular o seu próprio hook nas pesquisas na web por voz",
    kept_answers: (sayi) => adet(sayi, "permissão salva", "permissões salvas"),
    agent_permissions: (sayi) =>
      `Permissões maiores que as de hoje para ${adet(sayi, "agente", "agentes")}`,
    role_limits: (sayi) => `Limites maiores que os de hoje para ${adet(sayi, "papel", "papéis")}`,
    vault_for_agents: () => "Vault aberto aos agentes",
    memory_for_agents: () => "Memória aberta aos agentes",
    memories: (sayi) => `${adet(sayi, "registro", "registros")} da memória sem sua aprovação`,
    rooms: (sayi) => `${adet(sayi, "sala aberta", "salas abertas")}`,
    moving_chats: () => "Mover um chat para outro provedor",
    skill_suggestions: () => "Sugestões de habilidades pelos agentes",
    local_models: () => "Procurar e usar modelos locais",
    model_routing: () => "Escolha do modelo por regras",
    mcp_servers: (sayi) => adet(sayi, "servidor MCP ativado", "servidores MCP ativados"),
    routines: (sayi) => adet(sayi, "tarefa agendada ativada", "tarefas agendadas ativadas"),
    unknown: (sayi) => `${adet(sayi, "configuração", "configurações")} que esta versão não conhece`,
  },

  geriYukleBaslik: (zaman) => `Restaurar · ${zaman}`,
  once: "Antes",
  yedekAlinir: "O estado atual ganha um backup",
  silinmez: "Nenhum arquivo é apagado",
  degisecekler: "O que muda",
  eklenir: (sayi) => adet(sayi, "sessão adicionada", "sessões adicionadas"),
  cikar: (sayi) =>
    sayi === 1
      ? "1 sessão sai da lista e fica no backup feito antes"
      : `${s(sayi)} sessões saem da lista e ficam no backup feito antes`,
  oturumlar: "Sessões",
  degisir: "muda",
  degismez: "As sessões e as configurações continuam iguais.",
  kapaliGelecekler: "Volta desligado · não funciona até você ligar de novo",
  kapali: "desligado",
  yedekBilgisi: (surum, oturumlar) => `Feito com o Phoenix ${surum}, ${oturumlar}`,
  yedegeBakiliyor: "Verificando o backup inteiro…",
  yenidenBaslar: "O Phoenix reinicia e abre no estado do backup.",
  geriYukleniyor: "Preparando…",
  anahtarGerek:
    "Este backup foi feito com outra chave. Escolha o arquivo de chave que você exportou naquele computador.",
  anahtarSec: "Escolher arquivo de chave",
  mesgul: "Um agente está trabalhando. Tente de novo quando ele terminar ou você o parar.",
  degisti:
    "O backup ou as configurações mudaram nesse meio-tempo. Veja o que muda agora e confirme de novo.",
  saklanamadi: "Não foi possível fazer o backup do estado atual, então nada foi restaurado.",
  iptal: "Cancelar",
  kapat: "Fechar",

  hazir: "A restauração está pronta",
  hazirAciklama:
    "Ela vale quando o Phoenix reiniciar. O que for gravado até lá não entra no registro restaurado.",
  yenidenBaslat: "Reiniciar",
  baslatilamadi: "O Phoenix não conseguiu reiniciar. Saia pelo ícone da bandeja e abra-o de novo.",

  bulguBaslik: "Backup não gravado",
  bulguAciklama:
    "O registro tem texto que parece chave ou senha. Abaixo você vê onde, não o que ele diz.",
  bulgular: "Onde foi encontrado",
  olay: (sira) => `evento ${s(sira)}`,
  adsiz: "Sessão sem título",
  ayar: "Configuração",
  bulguDaha: (sayi) => `mais ${adet(sayi, "lugar", "lugares")}`,
  neYapmali: "O que você pode fazer",
  gercekse: "Se for uma chave de verdade, troque-a onde você a obteve.",
  gizleAciklama:
    "Se fizer o backup ocultando, pontos cobrem esses lugares no backup. O registro no Phoenix não muda.",
  gizleyerek: "Fazer backup ocultando",
  gizleyerekGeri: "Fazer backup ocultando e restaurar",

  anahtarUyari:
    "Este arquivo é a chave dos seus backups. Quem tiver ele e um backup pode ler todas as suas sessões.",
  anahtarNerede: "Guarde-o separado dos backups, por exemplo em outro pen drive.",
  anahtarBesideDegil: "Não é gravado em uma pasta com backups",
  anahtarGosterilmez: "O valor não aparece em nenhuma tela",
  anahtarYaz: "Escolher pasta e gravar",
  anahtarYazildi: (dosya) => `Chave gravada: ${dosya}`,

  okunamadi: "Não foi possível ler os backups",
  yedeklenemedi: "Nenhum backup foi feito",
  ozenDegismedi: "Esta configuração não mudou",
  klasorOlmaz: "Esta pasta não serve",
  geriYuklenemedi: "Não foi restaurado",
  anahtarYazilamadi: "A chave não foi gravada",
  yazildi: (dosya) => `Backup gravado: ${dosya}`,
};
