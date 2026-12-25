import type { EkipMetinleri } from "./tr";

export const ptBR: EkipMetinleri = {
  model: "IA e modelo",
  modelAciklama: "Um novo chat com este agente começa com este modelo; você pode trocá-lo no chat.",
  modelYok: "Sem escolha, é usado o último modelo que você usou.",
  modelsiz: "Remover a escolha",
  bolumler: "Agentes e papéis",
  ajanlar: "Agentes",
  roller: "Papéis",
  yeniAjan: "Novo agente",
  yeniRol: "Novo papel",
  yeniAjanAdi: "Novo agente",
  yeniRolAdi: "Novo papel",
  ajanSayisi: (n) => `${n} ${n === 1 ? "agente" : "agentes"}`,
  rolSayisi: (n) => `${n} ${n === 1 ? "papel" : "papéis"}`,
  kuralSayisi: (n) => `${n} ${n === 1 ? "regra" : "regras"}`,
  yetkiSayisi: (n) => `${n} ${n === 1 ? "permissão" : "permissões"}`,
  rolsuz: "Sem papel",
  rolBulunamadi: "papel não encontrado",
  kimsede: "nenhum agente tem",
  ajanIpucu:
    "Um agente não depende do modelo: seja qual for o modelo em uso, este nome, papel e regras valem. Os agentes não podem mudar a própria definição nem as próprias permissões.",
  rolIpucu:
    "Um papel limita as permissões do agente e lhe dá uma instrução. Ele só tira, nunca acrescenta.",
  ajanYok: "Ainda não há agentes",
  ajanYokAciklama:
    "Adicione um agente e defina o nome, as regras e o que ele pode fazer. Um agente novo só lê arquivos.",
  rolYok: "Ainda não há papéis",
  rolYokAciklama:
    "Adicione um papel seu ou comece por um pronto. Um papel pronto não é dado a nenhum agente por conta própria.",
  ekle: "Adicionar",
  cogalt: "Duplicar",
  sil: "Excluir",
  degistir: "Mudar",
  ajanAdi: "Nome do agente",
  rolAdi: "Nome do papel",
  tanitim: "Apresentação",
  tanitimAciklama: "uma frase com que o agente se apresenta",
  rol: "Papel",
  rolKayip:
    "O papel deste agente não existe mais. Até você dar outro ou retirar o papel, ele não pode usar nenhuma ferramenta.",
  kurallar: "Regras (conselho) · só deste agente, o modelo pode não seguir",
  kuralYok: "Nenhuma regra só deste agente.",
  yetkiler: "Permissões (impostas) · o Phoenix as impõe, o agente não pode mudá-las",
  yetki: {
    read_files: "Ler arquivos",
    write_files: "Gravar arquivos",
    run_commands: "Comandos do shell",
    use_web: "Web",
  },
  rolDaraltti: "limitado pelo papel",
  ajandaKapali: "desligado no agente; o papel não abre",
  programlar: "Com o que ele inicia",
  baslar: "inicia",
  baslatilmaz: "não é iniciado",
  codexNeden:
    "O Codex não pergunta ao Phoenix quando lê arquivos, executa comandos que só leem ou pesquisa na web. Com uma dessas permissões desligada, não dá para impor o limite; por isso este agente não é iniciado com o Codex.",
  rolAlanlar: "Agentes com este papel",
  talimat: "Instrução",
  talimatAciklama: "uma linha dada aos agentes com o papel",
  sinir: "Limite de permissões",
  hangiAjan: "Agente na tabela",
  yetkiSutunu: "Permissão",
  ajanSutunu: "Permissão do agente",
  ajaninYetkisi: (ad) => `Permissão do agente (${ad})`,
  rolSiniri: "Limite do papel",
  gecerli: "Em vigor",
  acik: "ligado",
  kapali: "desligado",
  kimeSorar: "A quem pergunta quando trava",
  kimeSorarAciklama:
    "Se um agente com esse papel estiver na sala, ele é consultado primeiro; sem resposta, você. Ele faz uma pergunta e não recebe permissão.",
  sana: "A você",
  sinirAciklama:
    "Vale o que o agente e o papel permitem juntos. Um papel não abre o que está desligado no agente.",
  yetkiDegismez: "As permissões de nenhum agente mudam.",
  yetkiAcilir: "O papel deixa de segurar estas permissões e elas se abrem:",
  rolDegisir: (ad) => `Mudar o papel para "${ad}"?`,
  rolAlinir: "Deixar o agente sem papel?",
  rolSilBasligi: (ad) => `Excluir o papel "${ad}"?`,
  ajanSilBasligi: (ad) => `Excluir "${ad}"?`,
  ajanSilAciklama:
    "As sessões abertas com este agente ficam na lista, mas não podem mais usar nenhuma ferramenta.",
  kurallariDaSilinir: (n) =>
    n === 1 ? "A regra só dele também é excluída." : `As ${n} regras só dele também são excluídas.`,
  kimOlarak: "Trabalha como",
  ajansiz: "Sem agente",
  programlaOlmaz: (program) => `não inicia com ${program}`,
  ipucuOlmaz: (ad, program) =>
    `${ad} não é iniciado com ${program}; escolha outro programa ou agente`,
  karakter: "Personagem",
  karakterYok: "Sem personagem",
  karakterler: {
    damla: "Gota curiosa",
    bulut: "Nuvem sonolenta",
    kaktus: "Cacto espantado",
    kup: "Cubo dentuço",
    kabak: "Abóbora bigoduda",
    mantar: "Cogumelo de óculos",
    ahtapot: "Polvo de cartola",
    limon: "Limão zangado",
    tas: "Pedra sorridente",
    yumurta: "Ovo sonhador",
    kurbaga: "Sapo musical",
    alev: "Chama travessa",
  },
  hazirRoller: {
    planlayici: {
      name: "Planejador",
      instruction:
        "Divida o trabalho em passos pequenos e escreva o plano; não altere arquivos você mesmo.",
    },
    uygulayici: {
      name: "Executor",
      instruction:
        "Faça o passo recebido, rode os testes dele e diga em poucas palavras o que fez.",
    },
    inceleyici: {
      name: "Revisor",
      instruction:
        "Leia o diff e aponte cada problema com a linha; não altere o código você mesmo.",
    },
    belgeci: {
      name: "Documentador",
      instruction:
        "Registre o que foi feito na documentação e nas notas de versão; não escreva código.",
    },
  },
};
