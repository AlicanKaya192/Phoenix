import type { KapsayiciMetinleri } from "./tr";

export const ptBR: KapsayiciMetinleri = {
  baslik: "Execução em contêiner",
  ayar: "Executar o agente em um contêiner",
  aciklama:
    "O agente de cada novo chat abre em seu próprio contêiner do Docker e não vê seus arquivos fora da pasta do projeto. Os chats antigos continuam onde começaram.",
  motor: {
    missing:
      "O Docker não foi encontrado neste computador. Você poderá escolher isto depois de instalá-lo.",
    not_running:
      "O Docker está instalado, mas não está em execução. Abra o Docker e verifique de novo.",
    windows_containers:
      "O Docker está usando contêineres do Windows. Mude para contêineres do Linux no menu do Docker.",
  },
  yenidenDenetle: "Verificar de novo",
  uyari:
    "Um contêiner não é isolamento total: ele divide o kernel com outros contêineres. O agente pode gravar na pasta do projeto e acessar os endereços que você permitir.",
  imaj: {
    missing: "O contêiner dele não está pronto. O Docker baixa cerca de 1 GB.",
    building: "Em preparação; pode levar alguns minutos.",
    failed: "Não foi possível preparar.",
    ready: "O contêiner dele está pronto.",
  },
  hazirla: "Preparar",
  yenidenDene: "Tentar de novo",
  hazirlaniyor: "Preparando…",
  giris: (ajan: string) => `Como o ${ajan} acessa o modelo`,
  girisYollari: { key: "Chave de API", own: "Login próprio" },
  girisAciklama: {
    key: "A chave nunca entra no contêiner; o Phoenix a adiciona a cada solicitação do lado de fora. Você paga pelo que usar.",
    own: "Você entra uma vez dentro do contêiner com a sua assinatura. O login fica lá, onde o agente poderia lê-lo.",
  },
  anahtar: "Chave de API",
  anahtarVar: "Há uma chave salva no cofre de credenciais do sistema operacional.",
  anahtarYok: "Ainda não há chave; o agente não começa sem ela.",
  kaydet: "Salvar",
  kaldir: "Remover",
  girisYap: "Entrar pelo terminal",
  girisDurumu: {
    var: "Login feito no contêiner.",
    yok: "Sem login no contêiner.",
    bilinmiyor: "O estado do login aparece quando o contêiner estiver pronto.",
  },
  cikis: "Endereços que o contêiner pode acessar",
  cikisBos:
    "A lista está vazia: o agente só acessa o modelo dele. Pesquisa na web, leitura de páginas e download de pacotes ficam desligados.",
  cikisDolu:
    "Além do modelo, o agente só acessa estes endereços. A pesquisa na web do próprio modelo não é limitada por esta lista.",
  adres: "Endereço",
  adresIpucu: "exemplo: pypi.org",
  ekle: "Adicionar",
  adresiKaldir: (adres: string) => `Remover: ${adres}`,
  neler:
    "Os hooks e a configuração do Git e as pastas .claude, .codex e .gemini são somente leitura no contêiner. Um agente ali não pode usar o seu computador, o seu navegador nem os seus servidores MCP. O Gemini e os agentes de plugins não rodam em contêiner.",
  temizle: "Excluir arquivos dos contêineres",
  temizleAciklama:
    "Exclui os contêineres preparados, os logins dentro deles e o histórico do agente dos chats que começaram ali.",
  sil: "Excluir",
  temizlensinMi: "Excluir os arquivos dos contêineres?",
  temizleNe:
    "Os chats que começaram ali continuam legíveis no Phoenix, mas o agente não consegue retomá-los. Isso não pode ser desfeito.",
  vazgec: "Cancelar",
  okunamadi: "Não foi possível ler a configuração do contêiner",
  degismedi: "A configuração do contêiner não mudou",
  sorun: {
    bad_host:
      "Isso não é um nome de domínio. Escreva só o nome, por exemplo pypi.org; sem endereço IP.",
    too_many_hosts: "A lista está cheia. Remova antes um endereço que você não usa.",
    bad_key: "Isso não parece uma chave de API.",
    vault_failed: "O cofre de credenciais do sistema operacional não respondeu.",
    not_this_agent: "Este agente não roda em contêiner.",
    no_engine: "O Docker não está em execução.",
    image_missing: "Prepare o contêiner primeiro.",
    engine_failed:
      "O Docker não conseguiu fazer isso. Se um chat aberto usa o contêiner, feche-o antes.",
  },
  isaret: "Em contêiner",
  isaretNotu: "O agente deste chat roda em um contêiner do Docker.",
  baslamadi: "O agente não conseguiu começar no contêiner",
  engel: {
    not_this_agent:
      "Este agente não roda em contêiner. Escolha Claude ou Codex, ou desligue o contêiner em Configurações → Segurança e permissões.",
    no_engine:
      "O Docker não está em execução. Abra o Docker ou desligue o contêiner em Configurações → Segurança e permissões.",
    image_missing:
      "O contêiner dele não está pronto. Prepare-o em Configurações → Segurança e permissões.",
    sign_in_missing:
      "Falta o login no contêiner. Adicione uma chave ou entre em Configurações → Segurança e permissões.",
    not_started:
      "O Docker não conseguiu abrir o contêiner. Confira se o Docker está em execução e tente de novo.",
  },
};
