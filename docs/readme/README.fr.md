<p align="center"><img src="../../assets/phoenix-logo.svg" alt="Logo de Phoenix" width="128"></p>

<h1 align="center">Phoenix</h1>

<p align="center">Un logiciel de bureau qui répond à son nom, se sert de votre ordinateur à votre place et réunit vos agents d’IA dans une seule fenêtre.</p>

<p align="center">
  <a href="../../README.md">English</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.de.md">Deutsch</a> · <strong>Français</strong> · <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.zh.md">中文</a>
</p>

<p align="center"><a href="../video/phoenix.mp4"><img src="../images/video.webp" alt="Regarder la présentation de Phoenix" width="820"></a></p>

Vous dites « Phoenix, open VS Code and write a neural network from scratch » (ouvre VS Code et écris un réseau de neurones en partant de zéro). Phoenix ouvre le programme, écrit le code, l’exécute et vous prévient quand c’est fait. Pendant ce temps, une petite fenêtre en haut de l’écran, l’île, montre à quelle étape il en est.

Le même logiciel vous sert à écrire à Claude, Codex, Gemini et aux modèles installés sur votre ordinateur. On les appelle des agents : une IA qui répond aux questions et qui peut aussi écrire des fichiers, lancer des commandes et utiliser des programmes. Les agents travaillent avec votre compte, sur votre ordinateur. Phoenix ne vend pas de comptes et ne fait rien payer.

Pour commencer, [installez Phoenix](#installation), connectez l’un de vos agents et écrivez votre premier message. Une fois les modèles vocaux installés, vous pouvez aussi activer la voix.

**Sommaire :** [Île et voix](#lîle-et-la-voix) · [Agents](#travailler-avec-les-agents) · [Autorisations](#autorisations-et-sécurité) · [Salle de contrôle](#salle-de-contrôle-et-équipe) · [Vault](#vault) · [Téléphone](#téléphone) · [Automatisation](#automatisation) · [Outils de développement](#outils-de-développement) · [Apparence](#apparence-et-raccourcis) · [Confidentialité](#confidentialité) · [Installation](#installation) · [Compilation](#compiler-depuis-les-sources) · [Questions](#questions-fréquentes)

## L’île et la voix

![L’île, en haut de l’écran, affiche l’étape en cours de l’agent](../images/island.png)

L’île est une petite fenêtre en haut de l’écran. Quel que soit le programme où vous êtes, vous y voyez ce que fait Phoenix et c’est là que vous lui parlez.

### Le parcours d’une demande

1. **Vous l’appelez.** Le micro n’attend que le mot « Phoenix ». Quand l’île s’ouvre, il vous a entendu ; vous pouvez dire ce que vous voulez dans la même phrase.
2. **Phoenix fait le travail.** L’agent ouvre le programme dont il a besoin et regarde sa fenêtre. Il y clique, tape, fait glisser ou dessine.
3. **L’île montre les étapes.** L’étape en cours est écrite en mots simples. Laissez le pointeur sur l’île pour voir les étapes et le numéro de celle en cours.
4. **Vous entendez le résultat.** Quand le travail est fini, Phoenix le dit en une courte phrase. Quand il vous pose une question, vous pouvez répondre sans dire son nom.

![Phoenix écrit un réseau de neurones dans VS Code, avec l’étape en cours sur l’île](../images/computer.png)

### Ce que vous pouvez dire

| Vous dites | Ce qui se passe |
|---|---|
| « Phoenix, open VS Code and write a neural network from scratch » (ouvre VS Code et écris un réseau de neurones en partant de zéro) | Il ouvre VS Code, écrit le code, l’exécute et vous prévient quand c’est fait |
| « Phoenix, open the calculator » (ouvre la calculatrice) | Le programme s’ouvre sans passer par une IA |
| « Phoenix, will it rain tomorrow? » (va-t-il pleuvoir demain ?) | Il vous donne la météo en quelques mots ; la première fois, il demande votre ville |
| « Phoenix, remind me to turn off the oven in twenty minutes » (rappelle-moi d’éteindre le four dans vingt minutes) | Il vous le rappelle à l’heure dite |
| « Phoenix, set the volume to thirty percent » (mets le volume à trente pour cent) | Il règle le volume de l’ordinateur |
| « Phoenix, take a screenshot » (fais une capture d’écran) | Il range l’image dans votre dossier Images |
| « Phoenix, how far are you? » (tu en es où ?) | Il vous dit où en est le travail en cours |
| « Phoenix, stop, make the house blue » (arrête, fais la maison en bleu) | Il abandonne le travail en cours et passe à la nouvelle demande |
| « Phoenix, open a new chat » (ouvre une nouvelle discussion) | Votre prochaine demande commence dans une discussion à part |
| « Phoenix, switch to Opus with low effort » (passe à Opus avec un effort faible) | La discussion continue avec ce modèle ; sans effort précisé, il travaille avec un effort élevé |
| « Phoenix, have Claude write a calculator » (fais écrire une calculatrice par Claude) | Claude fait ce seul travail dans une discussion à part ; vous continuez à parler avec le modèle que vous avez choisi |
| « Phoenix, which model are you using? » (quel modèle utilises-tu ?) | Il vous dit le modèle et son effort, et les affiche sur l’île |
| « Phoenix, step back » (retire-toi) | Il quitte l’écran ; le travail en cours continue |

Vous pouvez demander autre chose pendant qu’un travail est en cours. Si la demande concerne ce travail, elle s’y ajoute. Sinon, Phoenix y répond à part et le premier travail ne s’arrête pas. Si vous dites son nom pendant qu’il parle, il se tait et vous écoute. Les commandes courtes pour le volume, la luminosité, la musique, l’heure, la batterie, le verrouillage de l’écran, les dossiers et le défilement d’une page s’exécutent sans passer par une IA.

Quand vous appelez Phoenix, l’île affiche sous « J’écoute » le modèle avec lequel vous parlez. Une nouvelle discussion commence avec le dernier que vous avez choisi, ici ou dans la fenêtre principale. Dans les réglages, sous Fenêtre îlot, vous pouvez aussi fixer le modèle de départ et son effort. Si le modèle nommé appartient à un autre agent, la même discussion continue avec lui. Avec votre message suivant, Phoenix lui transmet ce qui a été dit jusque-là ; les textes qui ressemblent à une clé ou à un mot de passe sont d’abord masqués, et les raisonnements et sorties d’outils n’en font pas partie. Un travail confié à un autre modèle sans changer est différent : il ne reçoit que cette demande et, si elle renvoie à ce que vous venez de dire, votre phrase précédente.

### Ce qu’il vous demande

- Pour les demandes à voix haute, il n’attend aucune autorisation pour ouvrir des programmes, dessiner, écrire des fichiers ou chercher sur le web. Vous pouvez désactiver ce réglage.
- Il demande avant de supprimer, d’envoyer, de télécharger depuis Internet ou d’installer un programme. Un « yes » (oui) ou un « no » (non) suffit.
- Les commandes qui suppriment des données se confirment uniquement à la main ; votre voix ne suffit pas.
- Si vous dites « allow everything » (tout autoriser), il ne demande plus rien dans cette discussion. Ce qui est irréversible reste demandé. « Ask me again » (redemande-moi) fait revenir les questions.

### Réglages et limites

La voix et l’utilisation de l’ordinateur sont désactivées au départ. Vous activez la voix dans Réglages → Fenêtre îlot. Pour l’instant, les deux ne fonctionnent que sous Windows.

- Si une demande à voix haute nécessite un autre programme, Phoenix active ce réglage et vous le dit. Si « Faire ce que je dis sans demander » est désactivé, il demande d’abord.
- Les terminaux, les paramètres système, les gestionnaires de mots de passe et la fenêtre de Phoenix sont fermés aux agents. Vous pouvez ouvrir chacun d’eux séparément dans les réglages.
- Les champs de mot de passe sont masqués dans l’image que voit l’agent. Phoenix les reconnaît à ce que le programme dit d’eux.
- L’image de la fenêtre utilisée est envoyée au modèle de l’agent. Claude, Codex et Gemini peuvent se servir de l’ordinateur ; les modèles locaux non.
- `Ctrl+Alt+Esc` empêche immédiatement les agents de se servir de l’ordinateur, quel que soit le programme où vous êtes.
- Le bouton du micro sur l’île coupe complètement l’écoute. Le travail en cours continue. Vous pouvez choisir vos propres touches pour cela, dans la présentation ou dans les réglages ; elles marchent dans tout programme.
- Phoenix comprend et parle les dix langues de l’interface. Il commence en turc si l’interface est en turc, sinon en anglais ; vous choisissez une autre langue dans les réglages. La voix chinoise se télécharge à part. Vous pouvez écouter les réponses avec une voix de femme ou d’homme, ou les lire à l’écran. La voix est créée par une IA sur votre ordinateur.

### Ce que l’île fait aussi

- **Demander par écrit :** un appui bref sur `Ctrl+Shift+Space` ouvre un champ de texte. Si vous maintenez les touches et parlez, vos paroles partent quand vous relâchez.
- **Carte d’autorisation :** quand un agent demande une autorisation, la carte apparaît aussi sur l’île. Il faut maintenir le bouton pour autoriser, pour qu’un clic accidentel ne compte pas.
- **Montrer le chemin :** un agent peut indiquer sur votre écran où vous devez cliquer, sans cliquer lui-même.
- **D’autres cartes :** l’historique du presse-papiers, une liste de tâches et les notifications des programmes de votre choix. Elles sont toutes désactivées au départ.
- **Rester discrète :** l’île n’apparaît ni dans les partages d’écran ni dans les enregistrements, et elle ne recouvre pas les programmes en plein écran. Vous pouvez changer les deux.

## Travailler avec les agents

![Une discussion avec un agent : la réponse, les outils utilisés et le champ de message](../images/chat.png)

| Agent | Comment il fonctionne |
|---|---|
| Claude | Avec le programme Claude Code de votre ordinateur et votre propre compte |
| Codex | Avec le programme Codex CLI de votre ordinateur et votre propre compte |
| Gemini | Avec le programme Antigravity CLI de Google (`agy`) et votre propre compte |
| Modèles locaux | Avec Ollama, LM Studio, llama.cpp, vLLM ou Jan ; ils ne font que discuter et n’utilisent aucun outil |
| Agents d’extensions | Des programmes qui parlent l’Agent Client Protocol (ACP) et viennent avec une extension |

Une CLI est un programme qui s’utilise en ligne de commande. Phoenix lance ces programmes pour vous. Il suffit d’en connecter un pour commencer. La liste des modèles vient aussi de l’agent lui-même, un nouveau modèle y apparaît donc.

- **Chat et Code :** dans Chat, vous posez des questions et faites rédiger des textes et créer des fichiers. Dans Code, vous choisissez un dossier et l’agent travaille sur les fichiers qu’il contient.
- **Côte à côte :** vous pouvez ouvrir deux, quatre ou six discussions dans une même fenêtre.
- **Écrire pendant le travail :** votre message rejoint la file d’attente, parvient tout de suite à l’agent au travail, ou interrompt le travail et prend sa place. Vous choisissez.
- **Bifurcations :** vous pouvez faire bifurquer une discussion à partir de n’importe quel message, ouvrir un sous-chat en dessous, ou poser une question sur un passage sélectionné dans une discussion à côté.
- **Fils :** un agent peut découper un travail en plusieurs parties. Chacune s’ouvre à droite avec sa propre conversation.
- **Appeler avec `@` :** tapez `@` dans le champ de message et choisissez un autre agent, ou un agent que vous avez défini. Votre message lui parvient avec la dernière réponse et s’ouvre dans une discussion à part.
- **Un autre agent dans la même discussion :** choisissez dans le menu des modèles celui de n’importe quel agent, et la discussion continue aussitôt avec lui. Le nouvel agent lit ce qui a été dit jusque-là ; cette partie va donc aussi à son entreprise.
- **Importer vos discussions :** depuis le menu, vous importez vos discussions de Claude Code, Codex et Antigravity, un projet entier d’un coup si vous voulez, et vous les poursuivez ici. Celles de ChatGPT et de claude.ai viennent de l’export des données de votre compte. Les discussions sont copiées ; les originaux ne changent pas.
- **Un plan d’abord :** vous pouvez demander d’abord un plan à un agent. Vous commentez une ligne du plan, et le travail ne commence pas tant que vous ne l’avez pas approuvé.
- **Planifier le message :** un message part dans une heure, le matin, ou quand votre quota d’utilisation se renouvelle.
- **Dicter :** le micro du champ de message transforme vos paroles en texte dans dix langues.
- **Choix du modèle par règles :** Phoenix choisit un modèle pour chaque tâche selon les règles que vous écrivez. Désactivé au départ.
- **Utilisation :** la part du quota de votre compte déjà consommée, telle que l’agent l’indique. Phoenix n’estime pas une valeur qui n’a pas été communiquée.

![Quatre discussions ouvertes côte à côte dans une fenêtre](../images/side-by-side.png)

Vous pouvez aussi définir vos propres agents. Vous donnez à chacun un nom, un rôle, des autorisations, des règles et un caractère. Si vous le souhaitez, vous choisissez aussi son modèle et l’effort de celui-ci. Cette définition reste valable quel que soit le modèle qui tourne en dessous.

## Autorisations et sécurité

![La carte d’autorisation d’une commande, avec les réponses possibles](../images/permission.png)

Quand un agent veut lancer une commande, une carte apparaît. Vous pouvez l’autoriser une fois, lui dire de ne plus redemander la même chose pendant cette session, ou refuser et écrire ce qu’il doit faire à la place. Les commandes qui semblent destructrices sont demandées à chaque fois.

- **Règles de commandes :** pour un motif, vous choisissez « Autoriser », « Demander » ou « Interdire ». Une interdiction vaut même avec le réglage « Ne pas demander ». Vous pouvez taper une commande et voir à l’avance ce que vos règles en font.
- **Emplacements fermés :** les fichiers de connexion des agents sont fermés dès le départ. Phoenix demande avant que des fichiers de clés comme `.env` soient lus.
- **Demander un secret :** si un agent a besoin d’un mot de passe ou d’une clé, une carte distincte apparaît. Phoenix ne donne la valeur qu’à cette commande et la masque dans la discussion et dans le journal.
- **Historique chiffré :** l’historique des sessions est conservé chiffré sur votre ordinateur. Sa clé est dans le trousseau du système d’exploitation.
- **Conteneur :** vous pouvez faire tourner Claude et Codex dans un conteneur Docker. L’agent n’y voit pas vos fichiers hors du dossier du projet. Désactivé au départ.
- **Observateur :** un second modèle peut regarder les appels d’outils et vous avertir. Il n’arrête rien. Désactivé au départ.
- **Audit et politique :** le contrôle de sécurité rassemble les réglages assouplis dans une liste. La personne qui administre un ordinateur peut limiter, avec un fichier de politique, jusqu’où les réglages peuvent être assouplis.

Il y a deux limites à connaître. Les règles de commandes regardent le texte d’une commande ; elles ne reconnaissent pas une commande qui atteint un fichier sans le nommer. Si vous assouplissez le réglage de Codex, Codex fait certaines choses sans demander, et Phoenix ne peut pas les vérifier. Cet avertissement s’affiche aussi à l’écran quand vous changez le réglage.

## Salle de contrôle et équipe

![La salle de contrôle avec les agents au travail, leur activité et l’état de l’ordinateur](../images/control-room.png)

La salle de contrôle montre tous les agents au travail sur un seul écran : ce qu’ils font, lesquels attendent votre accord, combien ils ont consommé et à quel point l’ordinateur est chargé. « Tout arrêter » suspend tous les agents.

- **Confier le travail :** vous passez une réponse et votre note à un autre agent. C’est Phoenix, et non le modèle, qui écrit qui l’a envoyée.
- **Salle :** les agents d’un même projet s’écrivent dans une salle commune. Vous y écrivez aussi, vous en appelez un avec `@` ou vous désignez un chef. Désactivé au départ, et le nombre de tours que les agents peuvent se lancer entre eux est limité.
- **Tâches :** vous écrivez les tâches sur des cartes et lancez un agent depuis une carte. L’agent travaille dans sa propre copie de travail.
- **File de fusion :** elle essaie des branches ensemble dans un dossier à part et cherche celle qui pose problème. La branche principale ne change qu’avec votre accord.
- **Mémoire du projet :** un agent propose une chose qu’il a apprise. Si vous l’acceptez, les sessions suivantes du même projet peuvent la retrouver.

## Vault

![La carte du vault, avec les notes disposées autour du cerveau](../images/vault-map.png)

Le vault est un dossier ordinaire qui contient vos notes, et les notes sont de simples fichiers Markdown. Vous l’activez si vous le souhaitez.

- Au début d’une nouvelle discussion, on vous demande s’il faut l’y enregistrer. Si vous dites oui, sa note s’écrit au fil de la discussion.
- Si vous utilisez Obsidian, vous pouvez relier votre propre vault, et les deux programmes utilisent les mêmes notes. Vous pouvez aussi y copier vos notes.
- La carte a trois vues. Dans « Anneau », les notes modifiées récemment sont près du cerveau, au milieu ; dans « Groupes », les dossiers sont des ballons ; dans « Plan », des traits montrent les liens entre les notes.
- Les agents ne lisent vos notes que si vous l’autorisez. L’écriture demande une autorisation à part, et on vous consulte pour chaque note.
- Les notes supprimées ou remplacées restent dans la corbeille. Elles n’en partent que lorsque vous la videz.

## Téléphone

![La liste des discussions dans l’application Android et une tâche en attente d’accord](../images/phone.png)

Avec l’application Android, vous continuez vos discussions sur votre téléphone quand vous quittez le bureau. Le téléphone se connecte directement à l’ordinateur sur le même réseau, sans serveur entre les deux. L’ordinateur doit être allumé, et il n’y a pas de connexion depuis l’extérieur de chez vous. Pour vous connecter, ouvrez Réglages → Téléphone et association sur l’ordinateur, scannez le code avec le téléphone et confirmez une fois que les deux écrans affichent le même code de vérification.

- Vous lisez vos discussions, écrivez à l’agent et en commencez de nouvelles. Vous pouvez aussi changer l’agent et le modèle d’une discussion.
- Vous répondez aux demandes d’autorisation. Quand vous approuvez, le téléphone demande votre empreinte ou le verrouillage d’écran.
- Les statistiques sont tenues jour par jour. Touchez un jour pour voir ses heures, ses modèles et ses discussions.
- Quand l’application est en arrière-plan, une notification vous signale qu’un agent a terminé ou attend votre réponse. Elle n’affiche jamais ce qui a été écrit.
- Vous lisez les notes de votre vault sur le téléphone, ou les copiez dans un dossier de votre choix. Une note que vous avez modifiée sur le téléphone n’est pas écrasée.
- Vous pouvez écrire un message au micro, ouvrir la page d’aide et mettre l’application à jour depuis l’application elle-même.

### L’agent se sert aussi de votre téléphone

Cette partie ne figure pas dans le fichier de l’application proposé sur la page des versions, car beaucoup de téléphones refusent une application venue d’ailleurs que de la boutique et qui demande le service d’accessibilité d’Android. Si vous la voulez, compilez l’application depuis les sources avec `PHOENIX_HANDS=1`.

Dites « open the settings on my phone and see how much battery is left » (ouvre les paramètres de mon téléphone et regarde combien il reste de batterie) : l’agent ouvre l’application, lit ce qui est à l’écran, touche, fait défiler et tape. Vous voyez chaque étape dans la discussion sur l’ordinateur. Il faut trois autorisations distinctes : les droits du téléphone sur l’ordinateur, l’interrupteur dans l’application et le réglage d’accessibilité d’Android. Les trois sont désactivées au départ.

- Il demande avant d’envoyer, d’acheter ou de supprimer quoi que ce soit, et avant de toucher à quelque chose dans les paramètres du téléphone.
- Il ne tape pas dans les champs de mot de passe. Il ne touche ni à l’application de Phoenix ni aux fenêtres d’autorisation d’Android.
- Tant que le téléphone est verrouillé, il ne fait rien.

Un téléphone nouvellement associé lit uniquement les discussions que vous avez choisi d’y montrer. Vous autorisez l’écriture et l’approbation sur l’ordinateur. Le travail lancé depuis le téléphone s’exécute en mode strict, c’est-à-dire que l’agent demande avant chaque commande.

Vous pouvez aussi écrire depuis votre propre bot Telegram sans installer l’application. Cette voie est désactivée au départ, les messages passent par les serveurs de Telegram et les autorisations se donnent toujours sur l’ordinateur.

## Automatisation

![La liste des tâches planifiées : heure, dernier résultat et interrupteur](../images/routines.png)

- **Tâches planifiées :** un agent fait le travail tout seul à l’heure ou à l’intervalle que vous fixez. Vous ne donnez à la tâche que les autorisations nécessaires. Une demande qui sort de ses règles vous attend ou est refusée. Vous pouvez plafonner son utilisation.
- **Déclencheurs :** une tâche démarre quand une requête web signée (webhook) arrive, ou quand une pull request ou une issue est ouverte dans un dépôt GitHub que vous choisissez.
- **Hooks :** une commande que vous avez approuvée s’exécute quand un agent écrit un fichier, quand un tour se termine ou quand l’agent d’une discussion se ferme. Si la commande change, elle doit être approuvée à nouveau.
- **Recettes et lots :** une recette est un fichier qui décrit un travail pas à pas et le relance avec d’autres valeurs. Vous approuvez d’abord les étapes une par une. Un lot exécute une recette pour chaque valeur que vous donnez, l’une après l’autre, et tient un rapport.
- **Consignes permanentes :** elles sont rappelées à l’agent à chaque tour du projet jusqu’à leur expiration.
- **Avis de fin :** après chaque exécution, un court message est envoyé à l’adresse que vous indiquez. Ce que vous écrivez n’est pas envoyé.

Une nouvelle tâche, les déclencheurs et l’avis de fin sont désactivés au départ. Phoenix doit être ouvert pour qu’une tâche s’exécute ; une exécution manquée est rattrapée une fois au plus.

## Outils de développement

- **Terminal :** il s’ouvre à côté de la discussion. L’agent ne le voit pas ; vous pouvez ajouter à votre message les lignes que vous sélectionnez.
- **Aperçu :** la page que vous créez s’ouvre à côté de la discussion. Vous sélectionnez un élément ou dessinez sur la page, puis écrivez ce qui doit changer.
- **Diff :** il montre les lignes modifiées. Vous commentez une ligne et l’envoyez à l’agent. Les motifs qui semblent risqués sont signalés.
- **Copie de travail séparée (worktree) :** chaque tâche d’agent peut s’exécuter dans une copie du projet sur sa propre branche.
- **Points de contrôle :** dans un dossier avec un dépôt git, un enregistrement est créé après chaque message. Vous pouvez ramener les fichiers à ce point.
- **Navigateur des agents :** l’agent visite les sites que vous autorisez dans un navigateur séparé, vide au départ. Il peut remplir des formulaires de connexion avec votre accord et sans voir votre mot de passe. Désactivé au départ.
- **MCP :** le Model Context Protocol est un moyen courant de donner aux agents des outils venus de l’extérieur. Vous ajoutez un serveur, importez ceux que vous avez ou connectez votre compte à un service.
- **Compétences :** ce sont des textes qui expliquent à un agent comment faire un certain type de travail. Vous activez celles qui sont prêtes, écrivez les vôtres ou cherchez sur GitHub.
- **Blender, Unity et Unreal Engine :** si l’un de ces programmes est sur votre ordinateur, Phoenix active de lui-même la compétence correspondante. L’agent prépare le modèle, la scène ou le code en arrière-plan ou, si vous voulez, sous vos yeux dans le programme ouvert. Il demande avant ses commandes, comme toujours. Vous pouvez retirer la compétence à tout moment. La partie Blender a été essayée avec le paquet Python de Blender 5.3. Les parties Unity et Unreal Engine suivent la documentation de leurs éditeurs et n’ont pas encore été essayées dans les vrais programmes.
- **Extensions :** une extension s’installe depuis un dossier de votre ordinateur et s’exécute comme un programme à part. Le [guide des extensions](../plugins.md) explique comment en écrire une.
- **API locale et onglet du navigateur :** un script à vous peut lire les discussions, mais ne peut ni lancer un travail ni donner un accord. Vous pouvez aussi utiliser Phoenix dans un onglet du navigateur sur le même ordinateur. Les deux sont désactivés au départ.

## Apparence et raccourcis

![La page Sécurité et autorisations dans la fenêtre des réglages](../images/settings.png)

L’interface existe en dix langues : turc, anglais, allemand, français, indonésien, japonais, coréen, portugais du Brésil, russe et chinois. Le thème peut être Phoenix, sombre, clair ou celui de votre système. La taille du texte, la densité et les animations se règlent aussi.

Les raccourcis les plus utilisés : `Ctrl+N` nouvelle discussion, `Ctrl+K` recherche dans les discussions, `Ctrl+Shift+P` palette de commandes, `Ctrl+Shift+K` salle de contrôle, `Ctrl+Shift+T` terminal. Vous pouvez tous les modifier dans Réglages → Raccourcis.

## Confidentialité

Phoenix n’envoie ni données d’utilisation ni rapports de plantage. Aucun serveur Phoenix ne collecte vos données. Voici ce qui quitte votre ordinateur :

| Quoi | Où cela va |
|---|---|
| Vos messages, vos pièces jointes et ce que lit l’agent | Au service de l’agent choisi : Anthropic, OpenAI ou Google |
| Ce que vous écrivez à un modèle local | Cela ne quitte pas l’ordinateur |
| Ce que vous dites devant l’ordinateur | La parole est transformée en texte sur l’ordinateur et aucun enregistrement n’est gardé ; le texte part vers l’agent comme un message |
| Ce que vous dictez sur le téléphone | À la reconnaissance vocale du téléphone ; si la langue n’y est pas installée, le son va au service vocal du téléphone (Google sur la plupart) |
| L’image du programme utilisé | Au modèle de l’agent, si l’utilisation de l’ordinateur est activée |
| Les mots affichés sur l’écran de votre téléphone | Au modèle de l’agent, si vous laissez les agents se servir du téléphone |
| Météo | Le nom et la position du lieu et le jour vont à open-meteo.com quand vous posez la question à voix haute |
| Recherche d’une nouvelle version | À github.com ; rien sur vous n’est envoyé, et elle peut être désactivée sur l’ordinateur |
| Téléchargement des modèles vocaux | À huggingface.co, quand vous le demandez |
| Envoi des sauvegardes | Au dépôt git que vous indiquez, uniquement chiffrées ; désactivé au départ |
| Recherche de compétences et déclencheur GitHub | Les mots cherchés ou le nom du dépôt surveillé vont à github.com |
| Telegram | Ce que vous et votre bot écrivez passe par les serveurs de Telegram ; désactivé au départ |
| Statut Discord | Le fait que vous utilisez Phoenix et le nombre d’agents au travail ; désactivé au départ |
| L’application pour téléphone | Directement à votre ordinateur sur le même réseau, chiffré de bout en bout |

Les serveurs MCP et les extensions que vous ajoutez peuvent se connecter à leurs propres adresses. Phoenix ne peut pas vérifier où ils se connectent. Vous pouvez sauvegarder vos réglages, vos règles et vos discussions, chiffrés, dans un dossier de votre choix. Si vous le souhaitez, chaque sauvegarde part aussi vers un dépôt git à vous. Vous pouvez également exporter toutes vos discussions d’un coup, en fichiers Markdown ou en texte brut. Le vault ne fait pas partie de la sauvegarde ; il reste dans son propre dossier.

## Installation

Les programmes d’installation sont sur la [page des versions](../../../../releases) : le grand paquet contient les modèles vocaux (environ 1,2 Go) et, avec le petit, vous les téléchargez depuis le logiciel quand vous voulez. Installez l’un des paquets sous Windows 10 ou 11, et le fichier de l’application sur un téléphone sous Android 9 ou plus récent. Si vous avez une carte graphique adaptée, vous pouvez télécharger dans les réglages un modèle supplémentaire de 1,9 Go ; Phoenix vous entend alors plus vite et avec moins d’erreurs.

Phoenix n’installe pas lui-même les programmes des agents. Après l’installation :

1. Installez le programme de l’agent que vous allez utiliser depuis sa propre page : [Claude Code](https://code.claude.com/docs/en/setup), [Codex CLI](https://developers.openai.com/codex/cli) ou [Antigravity CLI](https://antigravity.google/download). Pour les modèles locaux, un serveur comme Ollama suffit.
2. Ouvrez Phoenix et connectez l’agent. Vous vous identifiez sur l’écran de l’agent lui-même ; Phoenix ne voit pas votre mot de passe.
3. Écrivez votre premier message. Pour parler, activez **Écouter quand on dit « Phoenix »** dans Réglages → Fenêtre îlot.

Il n’y a pas encore de paquets pour macOS et Linux. La voix et l’utilisation de l’ordinateur ne fonctionnent pas sur ces deux systèmes. Phoenix vérifie lui-même s’il existe une nouvelle version. Il ne l’installe pas tant que vous n’avez pas dit « Mettre à jour », et il n’installe jamais un fichier dont la signature n’est pas vérifiée.

## Compiler depuis les sources

Il vous faut :

- Rust 1.99. La version est fixée par `rust-toolchain.toml`.
- Node 24.
- Un compilateur C et C++. OpenSSL et whisper.cpp sont compilés depuis les sources, la première compilation est donc longue.
- Sous Windows, Strawberry Perl. Le Perl fourni avec Git ne peut pas compiler OpenSSL. Avant de compiler, indiquez dans PowerShell où il se trouve : `$env:OPENSSL_SRC_PERL = "C:/Strawberry/perl/bin/perl.exe"`.
- Sous Linux, `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` et `libxdo-dev`.

Dans le dossier principal du dépôt :

```sh
cd apps/desktop
npm ci --ignore-scripts
cd ../..
node tools/installer.mjs
```

Le paquet est écrit dans `apps/desktop/src-tauri/target/release/bundle`. Sous Windows, la première compilation télécharge l’outil d’installation NSIS depuis github.com.

Pour les tests, lancez `cargo test --workspace --locked` dans le dossier principal, et `npm run typecheck`, `npm run lint` et `npm test` dans le dossier `apps/desktop`. Le code source de l’application pour téléphone est dans le dossier `apps/mobile`.

## Questions fréquentes

- **Phoenix est-il payant ?** Non. Pour Claude, Codex et Gemini, il vous faut votre propre compte, et les prix et limites de ces services s’appliquent. Les modèles locaux ne demandent aucun compte.
- **Voit-il le mot de passe de mon compte ?** Non. Vous vous identifiez sur l’écran de l’agent lui-même. Phoenix ne voit ni ne conserve vos identifiants.
- **Le micro est-il toujours ouvert ?** La voix est désactivée au départ. Si vous l’activez, le micro reste ouvert et attend le mot « Phoenix ». Le son est traité sur votre ordinateur et aucun enregistrement n’est gardé. Le bouton sur l’île le coupe à tout moment.
- **Dans quelles langues puis-je parler ?** Vous pouvez parler à Phoenix, et dans le micro du champ de message, dans les dix langues de l’interface. La plupart des actions immédiates, comme les rappels, la météo et le défilement, existent en turc et en anglais ; dans les autres langues, l’agent s’en charge.
- **Fonctionne-t-il sans Internet ?** La discussion avec un modèle local fonctionne sans Internet. Les modèles vocaux n’en ont pas besoin non plus, une fois téléchargés. Claude, Codex et Gemini en ont besoin.
- **Puis-je me connecter avec mon téléphone quand je ne suis pas chez moi ?** Non. Le téléphone et l’ordinateur doivent être sur le même réseau.
- **Et si un agent casse quelque chose ?** Dans un dossier avec un dépôt git, vous pouvez revenir à un point de contrôle. Les fichiers secrets comme `.env` ne font pas partie des points de contrôle. Dans un dossier sans dépôt git, aucun point de contrôle n’est créé.

## Licence et mentions

Phoenix est gratuit et son code source est ouvert, sous [Apache License 2.0](../../LICENSE). Vous pouvez l’utiliser, le modifier et le transmettre. Le nom et le logo de Phoenix ne sont pas couverts par cette licence.

Phoenix est un projet indépendant. Il fonctionne avec Claude Code, Codex et Gemini et n’est pas affilié à Anthropic, OpenAI ni Google. Les noms et les logos appartiennent à leurs propriétaires.

- La parole est transformée en texte par [Whisper](https://github.com/openai/whisper), qui tourne avec [whisper.cpp](https://github.com/ggml-org/whisper.cpp).
- La voix de Phoenix est produite par [Supertonic](https://github.com/supertone-inc/supertonic) et, pour la voix de femme en turc, par [EMA Lightning](https://huggingface.co/canberkkkkkk/ema-lightning). Ces voix sont créées par une IA et ne doivent pas être présentées comme la voix d’une personne réelle. La voix chinoise est produite par [MeloTTS](https://github.com/myshell-ai/MeloTTS).
- Les données météo sont fournies par [Open-Meteo.com](https://open-meteo.com/).

Le code repris d’autres projets et ses licences sont listés dans [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md). Les licences des modèles vocaux sont dans le dossier [licenses](../../licenses).
