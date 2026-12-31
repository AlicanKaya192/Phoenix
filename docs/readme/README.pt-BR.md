<p align="center"><img src="../../assets/phoenix-logo.svg" alt="Logotipo do Phoenix" width="128"></p>

<h1 align="center">Phoenix</h1>

<p align="center">Um programa para computador que atende pelo nome, usa a máquina para você e reúne os seus agentes de IA em uma só janela.</p>

<p align="center">
  <a href="../../README.md">English</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <strong>Português (Brasil)</strong> · <a href="README.ru.md">Русский</a> · <a href="README.zh.md">中文</a>
</p>

<p align="center"><a href="../video/phoenix.mp4"><img src="../images/video.webp" alt="Assista à apresentação do Phoenix" width="820"></a></p>

Você diz “Phoenix, open VS Code and write a neural network from scratch” (Phoenix, abra o VS Code e escreva uma rede neural do zero). O Phoenix abre o programa, escreve o código, executa e avisa quando termina. Enquanto isso, uma janelinha no topo da tela, a ilha, mostra em que passo ele está.

Você usa o mesmo programa para conversar com o Claude, o Codex, o Gemini e os modelos do seu próprio computador. Eles são chamados de agentes: IA que responde a perguntas e também grava arquivos, executa comandos e usa programas. Os agentes trabalham com a sua conta, no seu computador. O Phoenix não vende contas e não cobra nada.

Para começar, [instale o Phoenix](#instalação), conecte um dos seus agentes e escreva a primeira mensagem. Com os modelos de voz instalados, você também pode ativar a fala.

**Sumário:** [Ilha e voz](#a-ilha-e-a-sua-voz) · [Agentes](#trabalhar-com-agentes) · [Permissões](#permissões-e-segurança) · [Sala de controle](#sala-de-controle-e-equipe) · [Vault](#vault) · [Celular](#celular) · [Automação](#automação) · [Ferramentas de desenvolvimento](#ferramentas-de-desenvolvimento) · [Aparência](#aparência-e-atalhos) · [Privacidade](#privacidade) · [Instalação](#instalação) · [Compilação](#compilar-a-partir-do-código-fonte) · [Perguntas](#perguntas-frequentes)

## A ilha e a sua voz

![A ilha na borda superior da tela mostra o passo em que o agente está](../images/island.png)

A ilha é uma janelinha na borda superior da tela. Em qualquer programa que você esteja, é ali que você vê o que o Phoenix está fazendo e é ali que fala com ele.

### Como um pedido acontece

1. **Você chama.** O microfone espera só pela palavra “Phoenix”. Quando a ilha abre, ele ouviu você; dá para dizer o que quer na mesma frase.
2. **O Phoenix faz o trabalho.** O agente abre o programa de que precisa e olha a janela dele. Ali ele clica, digita, arrasta ou desenha.
3. **A ilha mostra os passos.** O passo atual aparece escrito em palavras simples. Pare o ponteiro sobre a ilha para ver os passos e o número do atual.
4. **Você ouve o resultado.** Quando o trabalho termina, o Phoenix avisa em uma frase curta. Quando ele pergunta algo, você pode responder sem dizer o nome dele.

![O Phoenix escrevendo uma rede neural no VS Code, com o passo atual na ilha](../images/computer.png)

### O que você pode dizer

| Você diz | O que acontece |
|---|---|
| “Phoenix, open VS Code and write a neural network from scratch” (Phoenix, abra o VS Code e escreva uma rede neural do zero) | Ele abre o VS Code, escreve o código, executa e avisa quando termina |
| “Phoenix, open the calculator” (Phoenix, abra a calculadora) | O programa abre sem consultar uma IA |
| “Phoenix, will it rain tomorrow?” (Phoenix, vai chover amanhã?) | Ele diz como vai estar o tempo em poucas palavras; na primeira vez, pergunta a sua cidade |
| “Phoenix, remind me to turn off the oven in twenty minutes” (Phoenix, daqui a vinte minutos me lembre de desligar o forno) | Ele lembra você quando o tempo acaba |
| “Phoenix, set the volume to thirty percent” (Phoenix, coloque o volume em trinta por cento) | Ele ajusta o volume do computador |
| “Phoenix, take a screenshot” (Phoenix, tire uma captura de tela) | Ele salva a imagem na sua pasta Imagens |
| “Phoenix, how far are you?” (Phoenix, em que pé está?) | Ele diz em que ponto está o trabalho em andamento |
| “Phoenix, stop, make the house blue” (Phoenix, pare, pinte a casa de azul) | Ele larga o trabalho em andamento e passa para o novo pedido |
| “Phoenix, open a new chat” (Phoenix, abra uma conversa nova) | O seu próximo pedido começa em uma conversa separada |
| “Phoenix, switch to Opus with low effort” (Phoenix, mude para o Opus com esforço baixo) | A conversa continua com esse modelo; se você não disser o esforço, ele trabalha com esforço alto |
| “Phoenix, have Claude write a calculator” (Phoenix, peça ao Claude para escrever uma calculadora) | O Claude faz só esse trabalho em uma conversa separada; você continua falando com o modelo que escolheu |
| “Phoenix, which model are you using?” (Phoenix, que modelo você está usando?) | Ele diz o modelo e o esforço, e mostra os dois na ilha |
| “Phoenix, step back” (Phoenix, pode se afastar) | Ele sai da tela; o trabalho em andamento continua |

Você pode pedir outra coisa enquanto um trabalho está em andamento. Se o pedido for sobre esse trabalho, entra nele. Se não for, o Phoenix responde à parte e o primeiro trabalho não para. Se você disser o nome dele enquanto ele fala, ele se cala e ouve você. Comandos curtos de volume, brilho, música, hora, bateria, bloqueio de tela, pastas e rolagem de página são executados sem passar por uma IA.

Quando você chama o Phoenix, a ilha mostra abaixo de “Ouvindo” com qual modelo você está falando. Uma conversa nova começa com o último que você escolheu, aqui ou na janela principal. Nas configurações, em Janela ilha, você também pode fixar o modelo inicial e o esforço dele. Se o modelo que você disser for de outro agente, a mesma conversa continua com ele. Com a sua próxima mensagem, o Phoenix entrega a ele o que foi dito até ali; textos que parecem chave ou senha são ocultados antes, e raciocínios e saídas de ferramentas ficam de fora. Um trabalho dado a outro modelo sem trocar é diferente: ele recebe só esse pedido e, se o pedido se referir ao que você disse antes, também a sua frase anterior.

### O que ele pergunta

- Nos pedidos por voz, ele não espera permissão para abrir programas, desenhar, gravar arquivos ou pesquisar na web. Você pode desativar essa configuração.
- Ele pergunta antes de apagar, enviar, baixar da internet ou instalar um programa. Basta um “yes” (sim) ou “no” (não).
- Comandos que apagam dados só são confirmados com a mão; a sua voz não basta para eles.
- Se você disser “allow everything” (permitir tudo), ele para de perguntar naquela conversa. O que não pode ser desfeito continua sendo perguntado. “Ask me again” (volte a me perguntar) traz as perguntas de volta.

### Configurações e limites

A fala e o uso do computador vêm desligados. Você ativa a fala em Configurações → Janela ilha. Por enquanto, os dois só funcionam no Windows.

- Se um pedido por voz precisar de outro programa, o Phoenix ativa essa configuração e avisa você. Se “Fazer o que eu falar sem perguntar” estiver desligada, ele pergunta antes.
- Terminais, configurações do sistema, gerenciadores de senhas e a própria janela do Phoenix ficam fechados aos agentes. Você pode liberar cada um separadamente nas configurações.
- Os campos de senha são cobertos na imagem que o agente vê. O Phoenix reconhece esses campos pelo que o programa informa sobre eles.
- A imagem da janela em uso vai para o modelo do agente. Claude, Codex e Gemini podem usar o computador; os modelos locais não.
- `Ctrl+Alt+Esc` impede na hora que os agentes continuem usando o computador, em qualquer programa que você esteja.
- O botão de microfone na ilha desliga a escuta por completo. O trabalho em andamento continua. Você pode definir suas próprias teclas para isso na apresentação ou nas configurações; elas funcionam em qualquer programa.
- O Phoenix entende e fala os dez idiomas da interface. Ele começa em turco quando a interface está em turco e em inglês nos outros casos; você escolhe outro idioma nas configurações. A voz em chinês é baixada à parte. Você pode ouvir as respostas em voz de mulher ou de homem, ou vê-las como texto na tela. A voz é gerada por IA no seu computador.

### O que mais há na ilha

- **Perguntar por escrito:** Pressione `Ctrl+Shift+Space` rapidamente para abrir uma caixa de texto. Se você segurar as teclas e falar, suas palavras são enviadas quando soltar.
- **Cartão de permissão:** Quando um agente pede permissão, o cartão também aparece na ilha. Para permitir, você segura o botão, assim um clique sem querer não conta.
- **Mostrar o caminho:** Um agente pode marcar na sua tela onde você precisa clicar, sem clicar por você.
- **Mais cartões:** Histórico da área de transferência, uma lista de tarefas e as notificações dos programas que você escolher. Todos vêm desligados.
- **Ficar escondida:** A ilha não aparece em compartilhamentos de tela nem em gravações, e não cobre programas em tela cheia. Você pode mudar as duas coisas.

## Trabalhar com agentes

![Uma conversa com um agente: a resposta, as ferramentas usadas e a caixa de mensagem](../images/chat.png)

| Agente | Como funciona |
|---|---|
| Claude | Com o programa Claude Code no seu computador e a sua própria conta |
| Codex | Com o programa Codex CLI no seu computador e a sua própria conta |
| Gemini | Com o programa Antigravity CLI, do Google (`agy`), e a sua própria conta |
| Modelos locais | Com Ollama, LM Studio, llama.cpp, vLLM ou Jan; só conversam e não usam ferramentas |
| Agentes de extensões | Programas que falam o Agent Client Protocol (ACP) e vêm com uma extensão |

Uma CLI é um programa que roda na linha de comando. O Phoenix inicia esses programas para você. Conectar um deles já basta para começar. A lista de modelos também vem do próprio agente, então um modelo novo aparece nela.

- **Conversa e Código:** Em Conversa você faz perguntas e pede textos e arquivos. Em Código você escolhe uma pasta, e o agente trabalha com os arquivos dela.
- **Lado a lado:** Você pode abrir duas, quatro ou seis conversas em uma só janela.
- **Escrever enquanto ele trabalha:** A sua mensagem entra na fila, chega na hora ao agente em execução ou interrompe o trabalho e toma o lugar dele. Você escolhe.
- **Ramificar:** Você pode ramificar uma conversa a partir de qualquer mensagem, abrir uma subconversa dentro dela ou perguntar sobre um trecho selecionado em uma conversa paralela.
- **Threads:** Um agente pode dividir o trabalho em partes. Cada parte abre à direita com a própria conversa.
- **Chamar com `@`:** Digite `@` na caixa de mensagem e escolha outro agente, ou um que você mesmo definiu. A sua mensagem vai para ele junto com a última resposta e abre em uma conversa própria.
- **Outro agente na mesma conversa:** Escolha no menu de modelos o modelo de qualquer agente e a conversa continua com ele na hora. O novo agente lê o que foi dito até ali, então essa parte também vai para a empresa dele.
- **Trazer as suas conversas:** Pelo menu, você traz as conversas do Claude Code, do Codex e do Antigravity, um projeto inteiro de uma vez se quiser, e continua aqui. As do ChatGPT e do claude.ai vêm da exportação de dados da sua conta. As conversas são copiadas; as originais não mudam.
- **Plano primeiro:** Você pode pedir um plano ao agente antes. Você comenta uma linha do plano, e o trabalho só começa depois da sua aprovação.
- **Agendar uma mensagem:** A mensagem é enviada daqui a uma hora, de manhã ou quando a sua cota de uso se renovar.
- **Ditado:** O microfone na caixa de mensagem transforma a sua fala em texto em dez idiomas.
- **Escolha de modelo:** O Phoenix escolhe um modelo para cada tarefa conforme regras que você escreve. Vem desligado.
- **Uso:** Mostra quanto da cota da sua conta já foi usado, conforme o agente informa. Ele não estima um valor que não foi informado.

![Quatro conversas abertas lado a lado em uma janela](../images/side-by-side.png)

Você também pode definir seus próprios agentes. Cada um recebe um nome, um papel, permissões, regras e uma personalidade. Se quiser, você também escolhe o modelo e o esforço dele. A definição vale seja qual for o modelo que roda por baixo.

## Permissões e segurança

![O cartão de permissão de um comando, com as respostas possíveis](../images/permission.png)

Quando um agente quer executar um comando, aparece um cartão. Você pode permitir uma vez, dizer para não perguntar de novo sobre a mesma coisa nesta sessão, ou recusar e escrever o que fazer no lugar. Comandos que parecem destrutivos são perguntados todas as vezes.

- **Regras de comandos:** Para um padrão, você define “Permitir”, “Perguntar” ou “Proibir”. Uma proibição vale mesmo com a configuração “Não perguntar”. Você pode digitar um comando e ver antes o que as suas regras fazem com ele.
- **Lugares fechados:** Os arquivos de login dos agentes já vêm fechados. O Phoenix pergunta antes de arquivos com chaves, como `.env`, serem lidos.
- **Pedido de segredo:** Se um agente precisa de uma senha ou chave, aparece um cartão separado. O Phoenix entrega o valor só àquele comando e o oculta na conversa e no registro.
- **Histórico criptografado:** O histórico das sessões é guardado com criptografia no seu computador. A chave fica no chaveiro do sistema operacional.
- **Contêiner:** Você pode executar o Claude e o Codex em um contêiner do Docker. Ali o agente não vê os seus arquivos fora da pasta do projeto. Vem desligado.
- **Observador:** Um segundo modelo pode acompanhar as chamadas de ferramentas e alertar você. Ele não interrompe nada. Vem desligado.
- **Verificação e política:** A verificação de segurança mostra em uma única lista as configurações afrouxadas. Quem administra um computador pode limitar, com um arquivo de política, o quanto elas podem ser afrouxadas.

Há dois limites que você precisa conhecer. As regras de comandos olham o texto do comando; elas não reconhecem um comando que chega a um arquivo sem citar o nome dele. Se você afrouxar a configuração do Codex, ele faz algumas coisas sem perguntar, e o Phoenix não consegue verificá-las. Esse aviso também aparece na tela quando você muda a configuração.

## Sala de controle e equipe

![A sala de controle com os agentes em execução, a atividade deles e o estado do computador](../images/control-room.png)

A sala de controle mostra em uma só tela todos os agentes em execução: o que estão fazendo, quais esperam aprovação, quanto uso já gastaram e quão ocupado está o computador. “Parar tudo” suspende todos os agentes.

- **Repasse:** Você entrega uma resposta e a sua observação a outro agente. Quem escreve o remetente é o Phoenix, não o modelo.
- **Sala da equipe:** Os agentes do mesmo projeto escrevem uns aos outros em uma sala compartilhada. Você também escreve ali, chama um deles com `@` ou escolhe um líder. Vem desligada, e o número de turnos que os agentes podem iniciar uns para os outros é limitado.
- **Tarefas:** Você escreve as tarefas como cartões e inicia um agente a partir de um cartão. O agente trabalha na própria cópia de trabalho.
- **Fila de merge:** Testa as branches juntas em uma pasta separada e procura a que causa problema. A branch principal só muda com a sua aprovação.
- **Memória do projeto:** Um agente sugere algo que aprendeu. Se você aprovar, as próximas sessões do mesmo projeto conseguem encontrar isso.

## Vault

![O mapa do vault com as notas dispostas em volta do cérebro](../images/vault-map.png)

O vault é uma pasta comum que guarda as suas notas, e as notas são arquivos Markdown simples. Você o ativa se quiser.

- Quando uma conversa nova começa, ele pergunta se ela deve ser salva ali. Se você disser que sim, a nota dela vai sendo escrita conforme a conversa avança.
- Se você usa o Obsidian, pode conectar o seu próprio vault, e os dois programas usam as mesmas notas. Também dá para copiar as suas notas para cá.
- O mapa tem três visões. No anel, as notas alteradas há pouco ficam perto do cérebro, no meio; na visão de grupos, as pastas são balões; no plano, linhas mostram os links entre as notas.
- Os agentes só leem as suas notas se você permitir. Escrever exige uma permissão separada e é perguntado a cada nota.
- Notas apagadas ou sobrescritas ficam na lixeira. Elas só somem quando você a esvazia.

## Celular

![A lista de conversas no app Android e uma tarefa aguardando aprovação](../images/phone.png)

Com o app Android, você continua as conversas pelo celular quando sai da mesa. O celular se conecta direto ao computador na mesma rede, sem servidor no meio. O computador precisa estar ligado, e não há conexão de fora de casa. Para conectar, abra Configurações → Celular e pareamento no computador, escaneie o código com o celular e confirme quando as duas telas mostrarem o mesmo código de verificação.

- Você lê as conversas, escreve ao agente e inicia conversas novas. Também pode trocar o agente e o modelo de uma conversa.
- Você responde a pedidos de permissão. Ao aprovar, o celular pede a sua impressão digital ou o bloqueio de tela.
- As estatísticas são guardadas dia a dia. Toque em um dia para ver as horas, os modelos e as conversas dele.
- Com o app em segundo plano, uma notificação avisa que um agente terminou ou espera a sua resposta. Ela nunca mostra o que foi escrito.
- Você lê as notas do seu vault no celular, ou as copia para uma pasta que escolher. Uma nota que você alterou no celular não é sobrescrita.
- Você pode escrever uma mensagem pelo microfone, abrir a página de ajuda e atualizar o app por dentro dele.

### O agente também usa o seu celular

Esta parte não vem no arquivo do app da página de releases, porque muitos celulares recusam um app de fora da loja que pede o serviço de acessibilidade do Android. Se quiser usá-la, compile o app a partir do código-fonte com `PHOENIX_HANDS=1`.

Diga “open the settings on my phone and see how much battery is left” (abra as configurações do meu celular e veja quanta bateria resta), e o agente abre o app, lê o que está na tela, toca, rola e digita. Você vê cada passo na conversa no computador. Isso exige três permissões separadas: os direitos do celular no computador, a chave no app e a configuração de acessibilidade do Android. As três vêm desligadas.

- Ele pergunta antes de enviar, comprar ou apagar qualquer coisa, e antes de tocar em qualquer item das configurações do celular.
- Ele não digita em campos de senha. Não toca no app do próprio Phoenix nem nas caixas de permissão do Android.
- Com o celular bloqueado, ele não faz nada.

Um celular recém-pareado só lê as conversas que você escolheu mostrar nele. Você libera a escrita e a aprovação no computador. Trabalhos iniciados pelo celular rodam no modo estrito, ou seja, o agente pergunta antes de cada comando.

Você também pode escrever pelo seu próprio bot do Telegram, sem instalar o app. Esse caminho vem desligado, as mensagens passam pelos servidores do Telegram, e as permissões continuam sendo dadas no computador.

## Automação

![A lista de tarefas agendadas: horário, último resultado e a chave de ativação](../images/routines.png)

- **Tarefas agendadas:** Um agente faz o trabalho sozinho no horário ou intervalo que você definir. Você dá à tarefa só as permissões de que ela precisa. Um pedido fora das regras dela espera por você ou é recusado. Você pode colocar um teto no uso.
- **Gatilhos:** Uma tarefa começa quando chega uma requisição web assinada (webhook), ou quando um pull request ou uma issue é aberto em um repositório do GitHub que você escolher.
- **Hooks:** Um comando que você aprovou é executado quando um agente grava um arquivo, quando um turno termina ou quando o agente de uma conversa é encerrado. Se o comando mudar, precisa ser aprovado de novo.
- **Receitas e lotes:** Uma receita é um arquivo que descreve um trabalho passo a passo e repete o mesmo trabalho com outros valores. Antes, você aprova os passos um a um. Um lote executa uma receita para cada valor que você informar, um depois do outro, e guarda um relatório.
- **Instruções permanentes:** O agente é lembrado delas em cada turno do projeto até o prazo delas acabar.
- **Aviso de conclusão:** Depois de cada execução, envia uma mensagem curta para um endereço que você informar. O que você escreve não é enviado.

Uma tarefa nova, os gatilhos e o aviso de conclusão vêm desligados. O Phoenix precisa estar aberto para uma tarefa rodar; uma execução perdida é compensada no máximo uma vez.

## Ferramentas de desenvolvimento

- **Terminal:** Abre ao lado da conversa. O agente não o vê; você pode adicionar à mensagem as linhas que selecionar.
- **Prévia:** A página que você está criando abre ao lado da conversa. Você seleciona um elemento ou desenha sobre a página e escreve o que deve mudar.
- **Diff:** Mostra as linhas alteradas. Você comenta uma linha e a envia ao agente. Padrões que parecem arriscados são marcados.
- **Cópia de trabalho separada (worktree):** Cada tarefa de agente pode rodar em uma cópia do projeto, na própria branch.
- **Pontos de controle:** Em uma pasta com repositório git, um registro é feito depois de cada mensagem. Você pode voltar os arquivos para aquele ponto.
- **Navegador dos agentes:** O agente visita os sites que você permitir em um navegador separado, que começa vazio. Ele pode preencher formulários de login com a sua aprovação e sem ver a sua senha. Vem desligado.
- **MCP:** O Model Context Protocol é uma forma padrão de dar aos agentes ferramentas externas. Você adiciona um servidor, importa os que já tem ou conecta a sua conta em um serviço.
- **Habilidades:** Habilidades são textos que ensinam um agente a fazer um certo tipo de trabalho. Você ativa as que já vêm prontas, escreve as suas ou pesquisa no GitHub.
- **Blender, Unity e Unreal Engine:** Se um desses programas estiver no seu computador, o Phoenix ativa sozinho a skill dele. O agente faz o modelo, a cena ou o código em segundo plano ou, se você quiser, no programa aberto, enquanto você olha. Ele pede permissão antes dos comandos, como sempre. Você pode remover a skill quando quiser. A parte do Blender foi testada com o pacote Python do Blender 5.3. As partes do Unity e do Unreal Engine seguem a documentação dos fabricantes e ainda não foram testadas nos programas reais.
- **Extensões:** Uma extensão é instalada a partir de uma pasta do seu computador e roda como um programa separado. O [guia de extensões](../plugins.md) explica como criar uma.
- **API local e aba do navegador:** Um script seu pode ler as conversas, mas não pode iniciar trabalhos nem aprovar nada. Você também pode usar o Phoenix em uma aba do navegador no mesmo computador. Os dois vêm desligados.

## Aparência e atalhos

![A página Segurança e permissões na janela de configurações](../images/settings.png)

A interface está em dez idiomas: turco, inglês, alemão, francês, indonésio, japonês, coreano, português do Brasil, russo e chinês. O tema pode ser Phoenix, escuro, claro ou o do seu sistema. Também dá para ajustar o tamanho do texto, a densidade e o movimento.

Os atalhos mais usados: `Ctrl+N` nova conversa, `Ctrl+K` pesquisar nas conversas, `Ctrl+Shift+P` paleta de comandos, `Ctrl+Shift+K` sala de controle, `Ctrl+Shift+T` terminal. Você pode mudar todos em Configurações → Atalhos.

## Privacidade

O Phoenix não envia dados de uso nem relatórios de falha. Não existe um servidor do Phoenix coletando os seus dados. Isto é o que sai do seu computador:

| O quê | Para onde vai |
|---|---|
| Suas mensagens, anexos e o que o agente lê | Para o serviço do agente que você escolheu: Anthropic, OpenAI ou Google |
| O que você escreve a um modelo local | Não sai do computador |
| O que você fala no computador | A fala vira texto no computador e nenhuma gravação é guardada; o texto vai para o agente como uma mensagem |
| O que você dita no celular | Para o reconhecimento de fala do próprio celular; se o idioma não estiver instalado no celular, o áudio vai para o serviço de voz do aparelho (Google na maioria dos celulares) |
| A imagem do programa em uso | Para o modelo do agente, se o uso do computador estiver ligado |
| Os textos na tela do seu celular | Para o modelo do agente, se você deixar os agentes usarem o celular |
| Previsão do tempo | O nome e a posição do lugar e o dia vão para open-meteo.com quando você pergunta em voz alta |
| Verificação de versão nova | Para github.com; nada sobre você é enviado, e dá para desligar no computador |
| Download dos modelos de voz | Para huggingface.co, quando você pedir |
| Envio de backups | Para o repositório git que você informar, só com criptografia; vem desligado |
| Busca de habilidades e o gatilho do GitHub | As palavras que você busca ou o nome do repositório que você acompanha vão para github.com |
| Telegram | O que você e o seu bot escrevem passa pelos servidores do Telegram; vem desligado |
| Status no Discord | Que você usa o Phoenix e quantos agentes estão trabalhando; vem desligado |
| O app do celular | Direto para o seu computador na mesma rede, com criptografia de ponta a ponta |

Os servidores MCP e as extensões que você adiciona podem se conectar a endereços próprios. O Phoenix não consegue verificar aonde eles se conectam. Você pode fazer backup criptografado das configurações, regras e conversas em uma pasta que escolher. Se quiser, cada backup também vai para um repositório git seu. Também dá para exportar todas as conversas de uma vez, em arquivos Markdown ou de texto simples. O vault não entra no backup; ele fica na própria pasta.

## Instalação

Os instaladores estão na [página de releases](../../../../releases): o pacote grande já vem com os modelos de voz (cerca de 1,2 GB), e no pacote pequeno você os baixa de dentro do programa quando quiser. Instale um dos pacotes no Windows 10 ou 11, e o arquivo do app em um celular com Android 9 ou mais recente. Se a sua placa de vídeo for compatível, você pode baixar nas configurações mais um modelo, de 1,9 GB; com ele o Phoenix ouve você mais rápido e erra menos.

O Phoenix não instala os programas dos agentes por conta própria. Depois da instalação:

1. Instale o programa do agente que vai usar a partir da página dele: [Claude Code](https://code.claude.com/docs/en/setup), [Codex CLI](https://developers.openai.com/codex/cli) ou [Antigravity CLI](https://antigravity.google/download). Para modelos locais, um servidor como o Ollama basta.
2. Abra o Phoenix e conecte o agente. O login é feito na tela do próprio agente; o Phoenix não vê a sua senha.
3. Escreva a primeira mensagem. Para falar, ative “Ouvir quando disser ‘Phoenix’” em Configurações → Janela ilha.

Ainda não há pacotes para macOS e Linux. A fala e o uso do computador não funcionam nesses dois sistemas. O Phoenix verifica sozinho se há versão nova. Ele não instala nada até você escolher “Atualizar”, e nunca instala um arquivo cuja assinatura não foi verificada.

## Compilar a partir do código-fonte

Você precisa de:

- Rust 1.99. A versão é definida em `rust-toolchain.toml`.
- Node 24.
- Um compilador C e C++. O OpenSSL e o whisper.cpp são compilados a partir do código-fonte, por isso a primeira compilação demora.
- No Windows, o Strawberry Perl. O Perl que vem com o Git não consegue compilar o OpenSSL. Antes de compilar, informe no PowerShell onde ele está: `$env:OPENSSL_SRC_PERL = "C:/Strawberry/perl/bin/perl.exe"`.
- No Linux, `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` e `libxdo-dev`.

Na pasta principal do repositório:

```sh
cd apps/desktop
npm ci --ignore-scripts
cd ../..
node tools/installer.mjs
```

O pacote é gravado em `apps/desktop/src-tauri/target/release/bundle`. No Windows, a primeira compilação baixa de github.com o NSIS, a ferramenta que cria o instalador.

Para os testes, execute `cargo test --workspace --locked` na pasta principal, e `npm run typecheck`, `npm run lint` e `npm test` na pasta `apps/desktop`. O código-fonte do app do celular está na pasta `apps/mobile`.

## Perguntas frequentes

- **O Phoenix é pago?** Não. Para Claude, Codex e Gemini você precisa de uma conta própria, e valem os preços e limites desses serviços. Modelos locais não precisam de conta.
- **Ele vê a senha da minha conta?** Não. Você faz login na tela do próprio agente. O Phoenix não vê nem guarda os seus dados de acesso.
- **O microfone fica sempre ligado?** A fala vem desligada. Se você ativar, o microfone fica ligado e espera a palavra “Phoenix”. O som é processado no seu computador e nenhuma gravação é guardada. O botão na ilha desliga o microfone a qualquer momento.
- **Em que idiomas posso falar?** Você pode falar com o Phoenix, e no microfone da caixa de mensagem, nos dez idiomas da interface. A maior parte do que é feito na hora, como lembretes, clima e rolagem, existe em turco e inglês; nos outros idiomas, o agente faz isso.
- **Funciona sem internet?** Conversar com um modelo local funciona sem internet. Os modelos de voz também dispensam internet depois de baixados. Claude, Codex e Gemini precisam dela.
- **Posso me conectar pelo celular quando estou fora de casa?** Não. O celular e o computador precisam estar na mesma rede.
- **E se um agente estragar alguma coisa?** Em uma pasta com repositório git, você pode voltar a um ponto de controle. Arquivos secretos como `.env` não entram nos pontos de controle. Em uma pasta sem repositório git, nenhum ponto de controle é criado.

## Licença e avisos

O Phoenix é gratuito e tem código aberto, sob a [Apache License 2.0](../../LICENSE). Você pode usar, modificar e repassar. O nome e o logotipo do Phoenix não fazem parte dessa licença.

O Phoenix é um projeto independente. Ele funciona com Claude Code, Codex e Gemini e não tem vínculo com a Anthropic, a OpenAI ou o Google. Nomes e logotipos pertencem aos seus donos.

- A fala é transformada em texto pelo [Whisper](https://github.com/openai/whisper), que roda com o [whisper.cpp](https://github.com/ggml-org/whisper.cpp).
- A voz do Phoenix é gerada pelo [Supertonic](https://github.com/supertone-inc/supertonic) e, na voz feminina em turco, pelo [EMA Lightning](https://huggingface.co/canberkkkkkk/ema-lightning). Essas vozes são geradas por IA e não podem ser apresentadas como a voz de uma pessoa real. A voz em chinês é gerada pelo [MeloTTS](https://github.com/myshell-ai/MeloTTS).
- Os dados meteorológicos são fornecidos por [Open-Meteo.com](https://open-meteo.com/).

O código vindo de outros projetos e as licenças dele estão listados em [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md). As licenças dos modelos de voz estão na pasta [licenses](../../licenses).
