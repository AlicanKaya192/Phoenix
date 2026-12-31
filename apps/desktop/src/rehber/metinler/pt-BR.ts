import type { RehberMetinleri } from "./tr";

export const ptBR: RehberMetinleri = {
  baslik: "Conheça o Phoenix",
  bolumler: "Partes",
  kapat: "Fechar a apresentação",
  geri: "Voltar",
  ileri: "Avançar",
  basla: "Começar",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Seus agentes",
    baslik: "Funciona com a sua própria conta",
    metin:
      "O Phoenix reúne em uma só janela o Claude, o Codex e o Gemini do seu computador. Você entra com a sua própria assinatura; o Phoenix nunca vê a sua senha. Basta conectar um deles para começar. Pelo menu, você pode trazer as conversas antigas do Claude Code, do Codex, do Antigravity e do ChatGPT e continuá-las aqui.",
    dugme: "Abrir suas contas",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} e ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} para perguntas, ${kod} para projetos`,
    metin: (sohbet, kod) =>
      `Os dois ícones no canto superior esquerdo trocam de lado. Em ${sohbet} você faz perguntas e pede textos e arquivos. Em ${kod} você escolhe uma pasta, e o agente trabalha com os arquivos dela. Se o Blender, o Unity ou o Unreal Engine estiver no seu computador, o agente também pode trabalhar nesse programa.`,
    sohbetOrnekleri: ["Simplifique este texto", "Monte uma tabela de orçamento mensal"],
    kodOrnekleri: ["Descubra por que os testes falham e corrija", "Refaça a página de login"],
  },
  izin: {
    ad: "Permissões",
    baslik: "Você é consultado antes de algo importante",
    metin:
      "Quando um agente quer executar um comando, aparece um cartão como este. Você pode permitir uma vez, pedir para não perguntar de novo sobre a mesma coisa ou dizer não. Comandos que apagam dados são perguntados todas as vezes.",
    dugme: "Escolher o que é perguntado",
  },
  ada: {
    ad: "Ilha",
    baslik: "Veja o que acontece com o Phoenix em segundo plano",
    metin:
      "A ilha é a janelinha na borda superior da tela. Enquanto um agente trabalha, ela mostra a etapa atual. Passe o ponteiro sobre ela para ver as etapas; se ele precisar de permissão, você responde ali mesmo.",
    dugme: "Configurar a ilha",
    is: "Preparar o trabalho",
    adimlar: ["Ler o enunciado", "Reunir as fontes", "Escrever as respostas", "Salvar o arquivo"],
  },
  sesli: {
    ad: "Falar",
    baslik: "Diga primeiro “Phoenix”, depois o que você quer",
    metin:
      "O microfone espera só pelo nome, então comece cada pedido com “Phoenix”. Quando a ilha abre, ele ouviu você. Abaixo aparece com qual modelo você está falando. Dá para interromper do mesmo jeito enquanto ele trabalha. Os arquivos de voz são baixados uma vez, nas configurações. Turco e inglês já vêm prontos, e os outros oito idiomas você escolhe nas configurações; a voz em chinês é baixada à parte. Sua voz vira texto neste computador e não é guardada.",
    tusAciklama:
      "Liga e desliga o microfone em qualquer programa. Escolha agora ou depois nas configurações.",
    dugme: "Ativar a fala",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Abre programas e os usa" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Responde em poucas palavras" },
      { soz: "Phoenix, switch to Opus", ne: "Troca o modelo" },
      { soz: "Phoenix, have Claude write a game", ne: "Passa o trabalho para outro agente" },
      { soz: "Phoenix, step back", ne: "Sai da tela" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Suas notas e conversas em uma pasta sua",
    metin:
      "O vault é uma pasta comum do seu computador, ativada nas configurações. Se você usa o Obsidian, pode conectar o seu próprio vault ou copiar suas notas. Ao começar uma conversa nova, você decide se ela será salva ali. Os agentes só leem suas notas se você permitir.",
    dugme: "Configurar o vault",
    klasorler: ["Conversas", "Decisões", "Ideias", "Projetos"],
    not: "Plano do fim de semana",
    satirlar: ["Sair no sábado de manhã.", "Duas opções de hotel:"],
    bag: "Comparação de hotéis",
  },
  harita: {
    ad: "Mapa do vault",
    baslik: "Todas as suas notas em volta do cérebro",
    metin:
      "Este mapa aparece quando você abre o vault. As notas que mudaram há pouco ficam perto do cérebro, as antigas mais longe; cada fatia é uma pasta. Clique em um nome para abrir a nota. Você também pode mudar para as visões de grupos e de plano.",
  },
  telefon: {
    ad: "Celular",
    baslik: "Continue no celular quando sair da mesa",
    metin:
      "Instale o app Phoenix no seu celular Android e pareie-o com este computador. Você lê as conversas, escreve para o agente e responde aos pedidos dele. Para isso, o computador precisa estar ligado e na mesma rede do celular.",
    dugme: "Adicionar celular",
    sohbetler: ["Orçamento mensal", "Página de login", "Plano do fim de semana"],
  },
  kisayollar: {
    ad: "Atalhos",
    baslik: "As teclas que você mais vai usar",
    metin:
      "Você pode mudar todas nas configurações. Esta apresentação fica no menu do canto superior esquerdo; abra de novo quando quiser.",
    dugme: "Todos os atalhos",
    yeni: "Nova conversa",
    ara: "Buscar nas conversas",
    palet: "Achar qualquer comando pelo nome",
    ayarlar: "Configurações",
  },
};
