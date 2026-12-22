import type { CodexIzinMetinleri } from "./tr";

export const ptBR: CodexIzinMetinleri = {
  grupNotu: "O Phoenix não consegue controlar o que o Codex não pergunta",
  neZamanSorsun: "Quando o Codex pergunta",
  nereyeYazabilsin: "Onde o Codex pode gravar",
  onay: {
    every_action: {
      ad: "Perguntar antes de cada ação",
      aciklama: "Pergunta antes de executar um comando ou alterar um arquivo.",
    },
    when_needed: {
      ad: "Perguntar quando achar necessário",
      aciklama: "O Codex decide quando perguntar; algumas ações não são perguntadas.",
    },
    never: {
      ad: "Nunca perguntar",
      aciklama: "Nenhuma ação é perguntada; o Phoenix também não consegue controlá-la.",
    },
  },
  yazma: {
    read_only: { ad: "Somente ler", aciklama: "Lê os arquivos e não pode alterar nenhum." },
    project_folder: {
      ad: "Gravar na pasta do projeto",
      aciklama: "Altera somente a pasta do projeto selecionado.",
    },
    everywhere: {
      ad: "Gravar em qualquer lugar",
      aciklama: "Pode alterar qualquer pasta que você acessa neste computador.",
    },
  },
  varsayilan: "padrão",
  varsayilanaDon: "Voltar ao padrão",
  kabukNotu: (secenek) => `Exceto o Codex: "${secenek}" está selecionado abaixo.`,
  uyariSatiri: "Aviso de afrouxamento",
  uyariSatiriAciklama: (secenek) =>
    `Desativado para "${secenek}". Se você ativar, ele volta a aparecer quando você mudar para essa opção.`,
  uyariyiAc: "Reativar o aviso",
  gevsetme: {
    when_needed: {
      baslik: "Deixar o Codex perguntar menos?",
      ne: "Com esta configuração, o próprio Codex decide quais ações perguntar a você.",
      risk: "Nos testes do Phoenix, alguns comandos e alterações de arquivos foram executados com esta configuração sem nunca chegar a um cartão de aprovação. O Phoenix não consegue controlar uma ação que não é perguntada: suas regras de proibição e o aviso de comandos destrutivos também não se aplicam.",
    },
    never: {
      baslik: "Deixar o Codex nunca perguntar?",
      ne: "O Codex executa comandos e altera arquivos sem perguntar a você.",
      risk: "Nenhuma ação chega a um cartão de aprovação e o Phoenix não consegue controlar nenhuma delas: suas regras de proibição e o aviso de comandos destrutivos também não se aplicam. Você só vê um comando errado depois que ele foi executado.",
    },
    everywhere: {
      baslik: "Deixar o Codex gravar em qualquer lugar?",
      ne: "O Codex também pode alterar arquivos fora da pasta do projeto.",
      risk: "Isso inclui seus documentos, seus arquivos de configuração e seus outros projetos. Uma alteração fora do projeto não pode ser desfeita pelo histórico do Git do projeto.",
    },
  },
  degismeyenler: "O que não muda",
  sorulanOnaydanGecer: "Toda ação que o Codex perguntar ainda passa pela sua aprovação",
  yazmaYeriDegismez: "Onde o Codex pode gravar não muda",
  komutlarGorunur: "Os comandos executados continuam aparecendo na conversa",
  sormaZamaniDegismez: "Quando o Codex pergunta não muda",
  geriDonebilirsin: (secenek) => `Você pode voltar ao padrão a qualquer momento: "${secenek}"`,
  birDahaGosterme: "Não mostrar este aviso de novo",
  birDahaGostermeAciklama: "Somente para esta opção. Você pode reativá-lo na página de segurança.",
  iptal: "Cancelar",
  yineDeDegistir: "Mudar mesmo assim",
  kapat: "Fechar",
};
