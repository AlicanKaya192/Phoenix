import type { PhoenixBeceriMetinleri } from "./tr";

export const ptBR: PhoenixBeceriMetinleri = {
  baslik: "Skills do Phoenix",
  anlatim:
    "Claude, Codex e Gemini olham aqui primeiro e, se a skill não estiver aqui, usam a do próprio programa. Uma skill adicionada vale a partir da próxima conversa.",
  bos: "Você ainda não adicionou nenhuma skill.",
  duzenle: "Editar",
  kaldir: "Remover",
  kaldirildi: "Removida. Os arquivos ficam aqui:",
  yeni: "Nova skill",
  githubAra: "Buscar no GitHub",
  hazirlar: "Skills prontas",
  hazirAnlatim:
    "Vêm com o Phoenix e ficam desativadas. As que você adiciona ficam ativas. As de Blender, Unity e Unreal se ativam sozinhas quando o programa está neste computador; a que você remove continua desativada.",
  ekle: "Adicionar",
  eklendi: "Adicionada",
  ad: "Nome",
  adIpucu: "exemplo-de-skill",
  neZaman: "Quando usar",
  neZamanIpucu: "O agente escolhe a skill por esta frase",
  metin: "O que fazer",
  metinIpucu: "Escreva os passos",
  kaydet: "Salvar",
  vazgec: "Cancelar",
  aramaKutusu: "Buscar skills no GitHub",
  aramaIpucu: "Por exemplo: changelog",
  ara: "Buscar",
  araniyor: "Buscando no GitHub…",
  aramaNotu: "As palavras que você digita vão para o GitHub, nada mais sobre você.",
  baskasininMetni:
    "Outras pessoas escreveram isto e ninguém verificou. Um agente segue o texto da skill que você adiciona; leia antes.",
  bulunamadi: "Nenhuma skill encontrada.",
  lisansYok: "licença não informada",
  metniGor: "Ver o texto",
  metniGizle: "Ocultar o texto",
  indirVeEkle: "Baixar e adicionar",
  sayfasi: "Abrir a página no GitHub",
  gizliMetin:
    "O texto tem caracteres invisíveis: um agente os lê, mas você não os vê. Você ainda pode adicioná-la.",
  yalnizProgram: "Só o programa que lê esta skill a usa.",
  phoenixeEkle: "Adicionar ao Phoenix",
  degismedi: "A skill não foi adicionada",
  kaldirilamadi: "A skill não foi removida",
  aranamadi: "A busca falhou",
  dosya: (n) => (n === 1 ? "1 arquivo" : `${n.toLocaleString("pt-BR")} arquivos`),
  program: (n) =>
    `${n === 1 ? "1 arquivo de programa" : `${n.toLocaleString("pt-BR")} arquivos de programa`}; o Phoenix não executa nenhum e, se um agente quiser, valem as suas permissões.`,
  yildiz: (n) => (n === 1 ? "1 estrela" : `${n.toLocaleString("pt-BR")} estrelas`),
  sorun: {
    bad_name: "O nome só pode ter letras minúsculas do inglês, números e hifens.",
    empty: "Escreva quando usar e o que fazer.",
    taken: "O Phoenix já tem uma skill com esse nome.",
    gone: "Não está mais lá. Tente de novo.",
    too_large: "Grande demais: no máximo 200 arquivos e 5 MB.",
    link: "Contém um link para outro lugar ou um nome de arquivo não aceito.",
    hidden_text: "O texto tem caracteres invisíveis: um agente os lê, mas você não os vê.",
    unreachable: "Nem todos os arquivos foram baixados. Verifique a conexão e tente de novo.",
    unwritable: "Não foi possível gravar no disco.",
  },
  aramaSorunu: {
    no_words: "Digite uma palavra para buscar.",
    no_answer: "O GitHub não respondeu. Verifique a conexão e tente de novo.",
    too_many: "O GitHub limita as buscas por minuto. Tente de novo em um minuto.",
  },
  hazir: {
    "clean-code": {
      ad: "Código limpo",
      anlatim: "Nomes, partes pequenas e o que não tocar ao escrever código",
    },
    "tests-first": {
      ad: "Primeiro o teste",
      anlatim: "Faz escrever um teste que falha antes de um recurso ou correção",
    },
    "find-the-cause": {
      ad: "Achar a causa",
      anlatim: "Faz buscar a causa real antes de mudar qualquer coisa",
    },
    "review-a-change": {
      ad: "Revisar uma mudança",
      anlatim: "Faz revisar uma mudança em várias passadas, com provas",
    },
    "plan-first": {
      ad: "Primeiro o plano",
      anlatim: "Faz escrever um plano curto e verificável antes de um trabalho grande",
    },
    "release-notes": {
      ad: "Notas de versão",
      anlatim: "Faz descrever as mudanças do ponto de vista de quem usa",
    },
    blender: { ad: "Blender", anlatim: "Faz criar modelos, cenas e renders no Blender" },
    unity: {
      ad: "Unity",
      anlatim: "Faz criar scripts, cenas, testes e builds em um projeto Unity",
    },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Faz criar fases, objetos e C++ em um projeto Unreal Engine",
    },
  },
};
