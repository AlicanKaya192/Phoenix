<p align="center"><img src="../../assets/phoenix-logo.svg" alt="Phoenix-Logo" width="128"></p>

<h1 align="center">Phoenix</h1>

<p align="center">Ein Desktop-Programm, das auf seinen Namen hört, deinen Computer für dich bedient und deine KI-Agenten in einem Fenster zusammenbringt.</p>

<p align="center">
  <a href="../../README.md">English</a> · <a href="README.tr.md">Türkçe</a> · <strong>Deutsch</strong> · <a href="README.fr.md">Français</a> · <a href="README.id.md">Bahasa Indonesia</a> ·
  <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.zh.md">中文</a>
</p>

<p align="center"><a href="../video/phoenix.mp4"><img src="../images/video.webp" alt="Das Vorstellungsvideo zu Phoenix ansehen" width="820"></a></p>

Du sagst „Phoenix, open VS Code and write a neural network from scratch“ (öffne VS Code und schreib ein neuronales Netz von Grund auf). Phoenix öffnet das Programm, schreibt den Code, führt ihn aus und sagt dir Bescheid, wenn es fertig ist. Währenddessen zeigt ein kleines Fenster am oberen Bildschirmrand, die Insel, bei welchem Schritt Phoenix gerade ist.

Im selben Programm schreibst du auch mit Claude, Codex, Gemini und den Modellen auf deinem eigenen Computer. Sie heißen Agenten: eine KI, die Fragen beantwortet und außerdem Dateien schreiben, Befehle ausführen und Programme bedienen kann. Die Agenten arbeiten mit deinem Konto und auf deinem Computer. Phoenix verkauft keine Konten und kostet nichts.

Für den Anfang [installierst du Phoenix](#installation), verbindest einen deiner Agenten und schreibst deine erste Nachricht. Sind die Modelle für die Sprachsteuerung installiert, kannst du auch das Sprechen einschalten.

**Inhalt:** [Insel und Stimme](#die-insel-und-deine-stimme) · [Agenten](#mit-agenten-arbeiten) · [Berechtigungen](#berechtigungen-und-sicherheit) · [Kontrollraum](#kontrollraum-und-team) · [Vault](#vault) · [Telefon](#telefon) · [Automatisierung](#automatisierung) · [Entwicklerwerkzeuge](#entwicklerwerkzeuge) · [Darstellung](#darstellung-und-tastenkürzel) · [Datenschutz](#datenschutz) · [Installation](#installation) · [Selbst bauen](#aus-dem-quellcode-bauen) · [Fragen](#häufige-fragen)

## Die Insel und deine Stimme

![Die Insel am oberen Bildschirmrand zeigt den Schritt, bei dem der Agent gerade ist](../images/island.png)

Die Insel ist ein kleines Fenster am oberen Bildschirmrand. Egal in welchem Programm du bist: Dort siehst du, was Phoenix tut, und dort sprichst du mit ihm.

### So läuft ein Auftrag ab

1. **Du rufst es.** Das Mikrofon wartet nur auf das Wort „Phoenix“. Geht die Insel auf, hat es dich gehört; deinen Wunsch kannst du im selben Satz sagen.
2. **Phoenix erledigt die Arbeit.** Der Agent öffnet das Programm, das er braucht, und sieht sich dessen Fenster an. Dort klickt, tippt, zieht oder zeichnet er.
3. **Die Insel zeigt die Schritte.** Der aktuelle Schritt steht dort in einfachen Worten. Hältst du den Mauszeiger auf die Insel, siehst du die Schritte und die Nummer des aktuellen.
4. **Du hörst das Ergebnis.** Ist die Arbeit fertig, sagt Phoenix das in einem kurzen Satz. Fragt es dich etwas, kannst du antworten, ohne seinen Namen zu sagen.

![Phoenix schreibt in VS Code ein neuronales Netz, auf der Insel steht der aktuelle Schritt](../images/computer.png)

### Was du sagen kannst

| Du sagst | Was passiert |
|---|---|
| „Phoenix, open VS Code and write a neural network from scratch“ (öffne VS Code und schreib ein neuronales Netz von Grund auf) | Es öffnet VS Code, schreibt den Code, führt ihn aus und sagt Bescheid, wenn es fertig ist |
| „Phoenix, open the calculator“ (öffne den Rechner) | Das Programm öffnet sich, ohne dass eine KI gefragt wird |
| „Phoenix, will it rain tomorrow?“ (regnet es morgen?) | Es sagt dir das Wetter in wenigen Worten; beim ersten Mal fragt es nach deiner Stadt |
| „Phoenix, remind me to turn off the oven in twenty minutes“ (erinnere mich in zwanzig Minuten daran, den Ofen auszuschalten) | Es erinnert dich, wenn die Zeit um ist |
| „Phoenix, set the volume to thirty percent“ (stell die Lautstärke auf dreißig Prozent) | Es stellt die Lautstärke des Computers ein |
| „Phoenix, take a screenshot“ (mach ein Bildschirmfoto) | Es legt das Bild in deinen Bilderordner |
| „Phoenix, how far are you?“ (wie weit bist du?) | Es sagt dir, wo die laufende Arbeit steht |
| „Phoenix, stop, make the house blue“ (stopp, mach das Haus blau) | Es lässt die laufende Arbeit fallen und wendet sich dem neuen Wunsch zu |
| „Phoenix, open a new chat“ (öffne einen neuen Chat) | Dein nächster Auftrag beginnt in einem eigenen Chat |
| „Phoenix, switch to Opus with low effort“ (wechsle zu Opus mit niedrigem Denkaufwand) | Der Chat geht mit diesem Modell weiter; nennst du keinen Denkaufwand, arbeitet es mit hohem |
| „Phoenix, have Claude write a calculator“ (lass Claude einen Taschenrechner schreiben) | Claude erledigt diese eine Aufgabe in einem eigenen Chat; du sprichst weiter mit dem Modell, das du gewählt hast |
| „Phoenix, which model are you using?“ (welches Modell nutzt du?) | Es nennt dir das Modell und den Denkaufwand und zeigt beides auf der Insel |
| „Phoenix, step back“ (zieh dich zurück) | Es verschwindet vom Bildschirm; die laufende Arbeit geht weiter |

Während eine Arbeit läuft, kannst du auch um etwas anderes bitten. Gehört es zu dieser Arbeit, wird es ihr hinzugefügt. Gehört es nicht dazu, beantwortet Phoenix es getrennt, und die erste Arbeit läuft weiter. Sagst du seinen Namen, während es spricht, verstummt es und hört dir zu. Kurze Befehle für Lautstärke, Helligkeit, Musik, Uhrzeit, Akku, Bildschirmsperre, Ordner und das Scrollen einer Seite werden ausgeführt, ohne an eine KI zu gehen.

Wenn du Phoenix rufst, zeigt die Insel unter „Ich höre zu“, mit welchem Modell du sprichst. Ein neuer Chat beginnt mit dem, das du zuletzt gewählt hast, hier oder im Hauptfenster. In den Einstellungen unter „Inselfenster“ kannst du Startmodell und Denkaufwand auch fest einstellen. Gehört das genannte Modell zu einem anderen Agenten, geht derselbe Chat mit ihm weiter. Mit deiner nächsten Nachricht gibt Phoenix ihm, was bis dahin gesagt wurde; Text, der wie ein Schlüssel oder Passwort aussieht, wird vorher verdeckt, Gedankengänge und Werkzeugausgaben bleiben weg. Anders ist es bei einer Aufgabe, die du ohne Wechsel einem anderen Modell gibst: es bekommt nur diesen Auftrag und, wenn er sich auf vorher Gesagtes bezieht, auch deinen vorigen Satz.

### Wonach Phoenix fragt

- Bei gesprochenen Aufträgen wartet es auf keine Erlaubnis, um Programme zu öffnen, zu zeichnen, Dateien zu schreiben oder im Web zu suchen. Diese Einstellung kannst du ausschalten.
- Es fragt, bevor es etwas löscht, sendet, aus dem Internet herunterlädt oder ein Programm installiert. Ein „yes“ (ja) oder „no“ (nein) genügt.
- Befehle, die Daten löschen, bestätigst du nur von Hand; deine Stimme reicht dafür nicht.
- Sagst du „allow everything“ (alles erlauben), fragt es in diesem Chat nicht mehr. Was sich nicht rückgängig machen lässt, wird weiterhin gefragt. Mit „Ask me again“ (frag mich wieder) kommen die Fragen zurück.

### Einstellungen und Grenzen

Sprechen und die Bedienung des Computers sind anfangs ausgeschaltet. Das Sprechen schaltest du unter Einstellungen → Inselfenster ein. Vorerst funktioniert beides nur unter Windows.

- Braucht ein gesprochener Auftrag ein anderes Programm, schaltet Phoenix diese Einstellung ein und sagt es dir. Ist „Gesprochenes ohne Rückfrage erledigen“ aus, fragt es vorher.
- Terminals, Systemeinstellungen, Passwortmanager und das eigene Fenster von Phoenix sind für Agenten gesperrt. Jedes davon kannst du in den Einstellungen einzeln freigeben.
- Passwortfelder werden in dem Bild, das der Agent sieht, abgedeckt. Phoenix erkennt diese Felder an dem, was das Programm über sie meldet.
- Das Bild des gerade benutzten Fensters geht an das Modell des Agenten. Claude, Codex und Gemini können den Computer bedienen, lokale Modelle nicht.
- `Ctrl+Alt+Esc` hindert Agenten sofort daran, den Computer weiter zu bedienen, egal in welchem Programm du bist.
- Die Mikrofontaste auf der Insel schaltet das Zuhören ganz aus. Die laufende Arbeit geht weiter. Dafür kannst du in der Einführung oder in den Einstellungen eigene Tasten festlegen; sie gelten in jedem Programm.
- Phoenix versteht und spricht die zehn Sprachen der Oberfläche. Mit türkischer Oberfläche beginnt es auf Türkisch, sonst auf Englisch; eine andere Sprache wählst du in den Einstellungen. Die chinesische Stimme wird eigens geladen. Die Antworten kannst du mit einer Frauen- oder Männerstimme hören oder als Text auf dem Bildschirm lesen. Die Stimme wird von einer KI auf deinem Computer erzeugt.

### Was die Insel noch kann

- **Schriftlich fragen:** Drückst du kurz `Ctrl+Shift+Space`, öffnet sich ein Textfeld. Hältst du die Tasten gedrückt und sprichst, werden deine Worte beim Loslassen gesendet.
- **Berechtigungskarte:** Bittet ein Agent um Erlaubnis, erscheint die Karte auch auf der Insel. Zum Erlauben hältst du die Taste gedrückt, damit ein versehentlicher Klick nicht zählt.
- **Den Weg zeigen:** Ein Agent kann auf deinem Bildschirm markieren, wo du klicken musst, ohne selbst zu klicken.
- **Weitere Karten:** Zwischenablage-Verlauf, eine Aufgabenliste und die Benachrichtigungen ausgewählter Programme. Alle sind anfangs ausgeschaltet.
- **Verborgen bleiben:** Die Insel ist in Bildschirmfreigaben und Aufnahmen nicht zu sehen und legt sich nicht über Programme im Vollbild. Beides kannst du ändern.

## Mit Agenten arbeiten

![Ein Chat mit einem Agenten: die Antwort, die benutzten Werkzeuge und das Eingabefeld](../images/chat.png)

| Agent | So läuft er |
|---|---|
| Claude | Mit dem Programm Claude Code auf deinem Computer und deinem eigenen Konto |
| Codex | Mit dem Programm Codex CLI auf deinem Computer und deinem eigenen Konto |
| Gemini | Mit Googles Programm Antigravity CLI (`agy`) und deinem eigenen Konto |
| Lokale Modelle | Mit Ollama, LM Studio, llama.cpp, vLLM oder Jan; sie chatten nur und benutzen keine Werkzeuge |
| Agenten aus Erweiterungen | Programme, die das Agent Client Protocol (ACP) sprechen und mit einer Erweiterung kommen |

Eine CLI ist ein Programm, das über die Befehlszeile läuft. Phoenix startet diese Programme für dich. Für den Anfang reicht es, eines davon zu verbinden. Auch die Liste der Modelle kommt vom Agenten selbst, ein neues Modell taucht also darin auf.

- **Chat und Code:** Im Chat stellst du Fragen und lässt Texte und Dateien erstellen. Bei Code wählst du einen Ordner, und der Agent arbeitet mit den Dateien darin.
- **Nebeneinander:** In einem Fenster kannst du zwei, vier oder sechs Chats öffnen.
- **Schreiben während der Arbeit:** Deine Nachricht kommt in die Warteschlange, erreicht den laufenden Agenten sofort oder hält die Arbeit an und tritt an ihre Stelle. Du wählst, was davon.
- **Verzweigen:** Du kannst einen Chat ab jeder Nachricht abzweigen, darunter einen Unterchat öffnen oder in einem Seitenchat zu einer markierten Stelle nachfragen.
- **Threads:** Ein Agent kann eine Arbeit in Teile zerlegen. Jeder Teil öffnet sich rechts mit seinem eigenen Gesprächsverlauf.
- **Mit `@` ansprechen:** Tippe `@` ins Eingabefeld und wähle einen anderen Agenten oder einen, den du selbst definiert hast. Deine Nachricht geht zusammen mit der letzten Antwort an ihn und öffnet sich in einem eigenen Chat.
- **Ein anderer Agent im selben Chat:** Wähle im Modellmenü ein Modell eines beliebigen Agenten, und der Chat geht sofort mit ihm weiter. Der neue Agent liest, was bisher gesagt wurde; dieser Teil geht also auch an sein Unternehmen.
- **Chats mitbringen:** Über das Menü übernimmst du deine Chats aus Claude Code, Codex und Antigravity, auf Wunsch ein ganzes Projekt auf einmal, und führst sie hier weiter. Chats aus ChatGPT und claude.ai kommen aus dem Datenexport deines Kontos. Chats werden kopiert; die Originale ändern sich nicht.
- **Erst planen:** Du kannst von einem Agenten zuerst einen Plan verlangen. Du kommentierst eine Zeile des Plans, und die Arbeit beginnt erst, wenn du ihn freigibst.
- **Nachricht planen:** Eine Nachricht geht in einer Stunde raus, am Morgen oder sobald sich dein Nutzungskontingent erneuert.
- **Diktieren:** Das Mikrofon im Eingabefeld macht aus dem, was du sagst, Text in zehn Sprachen.
- **Modellwahl nach Regeln:** Phoenix wählt für jede Aufgabe ein Modell nach den Regeln, die du schreibst. Anfangs ausgeschaltet.
- **Nutzung:** Zeigt, wie viel vom Kontingent deines Kontos verbraucht ist, so wie der Agent es meldet. Einen nicht gemeldeten Wert schätzt Phoenix nicht.

![Vier Chats nebeneinander in einem Fenster](../images/side-by-side.png)

Du kannst auch eigene Agenten definieren. Jedem gibst du einen Namen, eine Rolle, Berechtigungen, Regeln und einen Charakter. Wenn du willst, wählst du auch sein Modell und dessen Denkaufwand. Diese Definition gilt, egal welches Modell darunter läuft.

## Berechtigungen und Sicherheit

![Die Berechtigungskarte für einen Befehl mit den möglichen Antworten](../images/permission.png)

Will ein Agent einen Befehl ausführen, erscheint eine Karte. Du kannst ihn einmal erlauben, dem Agenten sagen, dass er in dieser Sitzung für dasselbe nicht erneut fragen soll, oder ablehnen und schreiben, was er stattdessen tun soll. Nach Befehlen, die zerstörerisch aussehen, wird jedes Mal gefragt.

- **Befehlsregeln:** Für ein Muster legst du „Erlauben“, „Fragen“ oder „Verbieten“ fest. Ein Verbot gilt auch bei der Einstellung „Nicht fragen“. Du kannst einen Befehl eintippen und vorab sehen, was deine Regeln daraus machen.
- **Gesperrte Orte:** Die Anmeldedateien der Agenten sind von Anfang an gesperrt. Bevor Dateien mit Schlüsseln wie `.env` gelesen werden, fragt Phoenix.
- **Nach einem Geheimnis fragen:** Braucht ein Agent ein Passwort oder einen Schlüssel, erscheint eine eigene Karte. Phoenix gibt den Wert nur an diesen Befehl und verbirgt ihn im Chat und im Protokoll.
- **Verschlüsselter Verlauf:** Der Sitzungsverlauf liegt verschlüsselt auf deinem Computer. Der Schlüssel dazu liegt im Schlüsselbund des Betriebssystems.
- **Container:** Claude und Codex kannst du in einem Docker-Container laufen lassen. Dort sieht der Agent deine Dateien außerhalb des Projektordners nicht. Anfangs ausgeschaltet.
- **Beobachter:** Ein zweites Modell kann sich die Werkzeugaufrufe ansehen und dich warnen. Es stoppt nichts. Anfangs ausgeschaltet.
- **Prüfung und Richtlinie:** Die Sicherheitsprüfung zeigt gelockerte Einstellungen in einer Liste. Wer einen Computer verwaltet, kann mit einer Richtliniendatei begrenzen, wie weit die Einstellungen gelockert werden dürfen.

Zwei Grenzen solltest du kennen. Befehlsregeln sehen sich den Text eines Befehls an; sie erkennen keinen Befehl, der eine Datei erreicht, ohne sie zu nennen. Lockerst du die Einstellung für Codex, erledigt Codex manches, ohne zu fragen, und Phoenix kann das nicht prüfen. Diese Warnung erscheint auch auf dem Bildschirm, wenn du die Einstellung änderst.

## Kontrollraum und Team

![Der Kontrollraum mit den laufenden Agenten, ihrer Aktivität und dem Zustand des Computers](../images/control-room.png)

Der Kontrollraum zeigt alle laufenden Agenten auf einem Bildschirm: was sie tun, welche auf eine Freigabe warten, wie viel Nutzung sie verbraucht haben und wie ausgelastet der Computer ist. „Alle anhalten“ pausiert alle Agenten.

- **Arbeit übergeben:** Du gibst eine Antwort und deine Notiz an einen anderen Agenten weiter. Wer sie geschickt hat, trägt Phoenix ein, nicht das Modell.
- **Raum:** Agenten im selben Projekt schreiben sich in einem gemeinsamen Raum. Du schreibst dort mit, sprichst einen mit `@` an oder bestimmst eine Leitung. Anfangs ausgeschaltet, und die Zahl der Durchläufe, die Agenten füreinander starten können, ist begrenzt.
- **Aufgaben:** Du schreibst Aufgaben als Karten und startest von einer Karte aus einen Agenten. Der Agent arbeitet in seiner eigenen Arbeitskopie.
- **Merge-Warteschlange:** Sie probiert Branches zusammen in einem eigenen Ordner aus und sucht den, der Ärger macht. Der Hauptbranch ändert sich nur mit deiner Freigabe.
- **Gedächtnis des Projekts:** Ein Agent schlägt etwas vor, das er gelernt hat. Stimmst du zu, können spätere Sitzungen im selben Projekt es finden.

## Vault

![Die Vault-Karte mit den Notizen rund um das Gehirn](../images/vault-map.png)

Der Vault ist ein gewöhnlicher Ordner für deine Notizen, und die Notizen sind einfache Markdown-Dateien. Du schaltest ihn ein, wenn du ihn möchtest.

- Beginnt ein neuer Chat, wirst du gefragt, ob er dort gespeichert werden soll. Sagst du Ja, wird seine Notiz im Lauf des Chats geschrieben.
- Nutzt du Obsidian, kannst du deinen eigenen Vault verbinden, und beide Programme verwenden dieselben Notizen. Du kannst deine Notizen auch hinüberkopieren.
- Die Karte hat drei Ansichten. Im „Ring“ stehen zuletzt geänderte Notizen nah am Gehirn in der Mitte, in der Ansicht „Gruppen“ sind Ordner Ballons, in der „Ebene“ zeigen Linien die Verweise zwischen den Notizen.
- Agenten lesen deine Notizen nur, wenn du es erlaubst. Das Schreiben braucht eine eigene Berechtigung, und für jede Notiz wird gefragt.
- Gelöschte und überschriebene Notizen bleiben im Papierkorb. Sie verschwinden erst, wenn du ihn leerst.

## Telefon

![Die Liste der Chats in der Android-App und eine Aufgabe, die auf Freigabe wartet](../images/phone.png)

Mit der Android-App führst du deine Chats am Telefon weiter, wenn du den Schreibtisch verlässt. Das Telefon verbindet sich im selben Netzwerk direkt mit dem Computer, ohne Server dazwischen. Der Computer muss eingeschaltet sein, und von außerhalb deiner Wohnung gibt es keine Verbindung. Zum Verbinden öffnest du am Computer Einstellungen → Telefon und Kopplung, scannst den Code mit dem Telefon und bestätigst, sobald beide Bildschirme denselben Prüfcode zeigen.

- Du liest deine Chats, schreibst dem Agenten und beginnst neue Chats. Auch den Agenten und das Modell eines Chats kannst du wechseln.
- Du beantwortest Berechtigungsanfragen. Beim Freigeben verlangt das Telefon deinen Fingerabdruck oder die Bildschirmsperre.
- Die Statistik wird Tag für Tag geführt. Tippe auf einen Tag, um seine Stunden, Modelle und Chats zu sehen.
- Ist die App im Hintergrund, meldet dir eine Benachrichtigung, dass ein Agent fertig ist oder auf deine Antwort wartet. Was geschrieben wurde, zeigt sie nie.
- Du liest die Notizen deines Vaults am Telefon oder kopierst sie in einen Ordner deiner Wahl. Eine am Telefon geänderte Notiz wird nicht überschrieben.
- Du kannst eine Nachricht per Mikrofon schreiben, die Hilfeseite öffnen und die App aus sich selbst heraus aktualisieren.

### Der Agent bedient auch dein Telefon

Dieser Teil fehlt in der App-Datei auf der Releases-Seite, weil viele Telefone eine App ablehnen, die nicht aus dem Store kommt und die Bedienungshilfen von Android verlangt. Wenn du ihn möchtest, baust du die App mit gesetztem `PHOENIX_HANDS=1` selbst aus dem Quellcode.

Sag „open the settings on my phone and see how much battery is left“ (öffne die Einstellungen auf meinem Telefon und sieh nach, wie viel Akku noch da ist), und der Agent öffnet die App, liest, was auf dem Bildschirm steht, tippt, scrollt und schreibt. Jeden Schritt siehst du im Chat am Computer. Dafür sind drei getrennte Berechtigungen nötig: die Rechte des Telefons am Computer, der Schalter in der App und die Bedienungshilfen-Einstellung von Android. Alle drei sind anfangs ausgeschaltet.

- Er fragt, bevor er etwas sendet, kauft oder löscht, und bevor er irgendetwas in den Einstellungen des Telefons antippt.
- Er schreibt nicht in Passwortfelder. Die App von Phoenix selbst und die Berechtigungsdialoge von Android rührt er nicht an.
- Solange das Telefon gesperrt ist, tut er nichts.

Ein frisch gekoppeltes Telefon liest nur die Chats, die du für die Anzeige am Telefon ausgewählt hast. Schreiben und Freigeben erlaubst du am Computer. Am Telefon begonnene Arbeit läuft im strengen Modus, das heißt, der Agent fragt vor jedem Befehl.

Du kannst auch über deinen eigenen Telegram-Bot schreiben, ohne die App zu installieren. Dieser Weg ist anfangs ausgeschaltet, die Nachrichten laufen über die Server von Telegram, und Berechtigungen erteilst du weiterhin am Computer.

## Automatisierung

![Die Liste der geplanten Aufgaben: Zeit, letztes Ergebnis und Schalter](../images/routines.png)

- **Geplante Aufgaben:** Ein Agent erledigt die Arbeit selbstständig zu einer Zeit oder in einem Abstand, den du festlegst. Du gibst der Aufgabe nur die Berechtigungen, die sie braucht. Eine Anfrage außerhalb ihrer Regeln wartet auf dich oder wird abgelehnt. Für die Nutzung kannst du eine Obergrenze setzen.
- **Auslöser:** Eine Aufgabe startet, wenn eine signierte Webanfrage (Webhook) eintrifft oder wenn in einem von dir gewählten GitHub-Repository ein Pull Request oder ein Issue geöffnet wird.
- **Hooks:** Ein von dir freigegebener Befehl läuft, wenn ein Agent eine Datei schreibt, wenn ein Durchlauf endet oder wenn sich der Agent eines Chats schließt. Ändert sich der Befehl, muss er neu freigegeben werden.
- **Rezepte und Stapel:** Ein Rezept ist eine Datei, die eine Arbeit Schritt für Schritt beschreibt und dieselbe Arbeit mit anderen Werten wiederholt. Zuerst gibst du die Schritte einzeln frei. Ein Stapel führt ein Rezept für jeden Wert aus, den du angibst, einen nach dem anderen, und führt darüber einen Bericht.
- **Daueranweisungen:** Der Agent wird in jedem Durchlauf des Projekts an sie erinnert, bis sie ablaufen.
- **Abschlussmeldung:** Nach jedem Lauf wird eine kurze Nachricht an eine Adresse geschickt, die du angibst. Was du schreibst, wird nicht mitgesendet.

Eine neue Aufgabe, die Auslöser und die Abschlussmeldung sind anfangs ausgeschaltet. Damit eine Aufgabe läuft, muss Phoenix geöffnet sein; ein verpasster Lauf wird höchstens einmal nachgeholt.

## Entwicklerwerkzeuge

- **Terminal:** Es öffnet sich neben dem Chat. Der Agent sieht es nicht; markierte Zeilen kannst du an deine Nachricht anhängen.
- **Vorschau:** Die Seite, an der du arbeitest, öffnet sich neben dem Chat. Du wählst ein Element aus oder zeichnest auf die Seite und schreibst, was sich ändern soll.
- **Diff:** Zeigt die geänderten Zeilen. Du kommentierst eine Zeile und schickst den Kommentar an den Agenten. Riskant wirkende Muster werden markiert.
- **Eigene Arbeitskopie (Worktree):** Jede Agentenaufgabe kann in einer Kopie des Projekts auf einem eigenen Branch laufen.
- **Kontrollpunkte:** In einem Ordner mit Git-Repository wird nach jeder Nachricht ein Stand festgehalten. Du kannst die Dateien auf diesen Punkt zurücksetzen.
- **Agenten-Browser:** Der Agent besucht von dir erlaubte Seiten in einem eigenen Browser, der leer startet. Anmeldeformulare kann er mit deiner Freigabe ausfüllen, ohne dein Passwort zu sehen. Anfangs ausgeschaltet.
- **MCP:** Das Model Context Protocol ist ein verbreiteter Weg, Agenten Werkzeuge von außen zu geben. Du fügst einen Server hinzu, importierst vorhandene oder verbindest dein Konto bei einem Dienst.
- **Skills:** Skills sind Texte, die einem Agenten erklären, wie er eine bestimmte Art von Arbeit macht. Du schaltest die fertigen ein, schreibst eigene oder suchst auf GitHub.
- **Blender, Unity und Unreal Engine:** Ist eines dieser Programme auf deinem Computer, schaltet Phoenix den passenden Skill von selbst ein. Der Agent erstellt das Modell, die Szene oder den Code im Hintergrund oder, wenn du möchtest, vor deinen Augen im offenen Programm. Vor seinen Befehlen fragt er wie immer. Den Skill kannst du jederzeit entfernen. Der Teil für Blender wurde mit dem Python-Paket von Blender 5.3 erprobt. Die Teile für Unity und Unreal Engine folgen den Anleitungen der Hersteller und wurden in den echten Programmen noch nicht erprobt.
- **Erweiterungen:** Eine Erweiterung wird aus einem Ordner auf deinem Computer installiert und läuft als eigenes Programm. Wie man eine schreibt, erklärt die [Anleitung für Erweiterungen](../plugins.md).
- **Lokale API und Browser-Tab:** Ein eigenes Skript kann die Chats lesen, aber keine Arbeit starten und nichts freigeben. Phoenix kannst du auch in einem Tab des Browsers auf demselben Computer nutzen. Beides ist anfangs ausgeschaltet.

## Darstellung und Tastenkürzel

![Die Seite „Sicherheit und Berechtigungen“ im Einstellungsfenster](../images/settings.png)

Die Oberfläche gibt es in zehn Sprachen: Türkisch, Englisch, Deutsch, Französisch, Indonesisch, Japanisch, Koreanisch, brasilianisches Portugiesisch, Russisch und Chinesisch. Als Design wählst du Phoenix, dunkel, hell oder das deines Systems. Auch Schriftgröße, Dichte und Bewegung lassen sich einstellen.

Die meistgenutzten Kürzel: `Ctrl+N` neuer Chat, `Ctrl+K` Chats durchsuchen, `Ctrl+Shift+P` Befehlspalette, `Ctrl+Shift+K` Kontrollraum, `Ctrl+Shift+T` Terminal. Alle kannst du unter Einstellungen → Tastenkürzel ändern.

## Datenschutz

Phoenix sendet keine Nutzungsdaten und keine Absturzberichte. Es gibt keinen Phoenix-Server, der deine Daten sammelt. Das hier verlässt deinen Computer:

| Was | Wohin es geht |
|---|---|
| Deine Nachrichten, Anhänge und was der Agent liest | An den Dienst des Agenten, den du gewählt hast: Anthropic, OpenAI oder Google |
| Was du einem lokalen Modell schreibst | Es verlässt den Computer nicht |
| Was du am Computer sagst | Die Sprache wird auf dem Computer zu Text, eine Aufnahme wird nicht behalten; der Text geht wie eine Nachricht an den Agenten |
| Was du am Telefon diktierst | An die eigene Spracherkennung des Telefons; ist die Sprache dort nicht installiert, geht der Ton an den Sprachdienst des Telefons (bei den meisten Google) |
| Das Bild des benutzten Programms | An das Modell des Agenten, wenn die Bedienung des Computers an ist |
| Die Wörter auf dem Bildschirm deines Telefons | An das Modell des Agenten, wenn du Agenten das Telefon benutzen lässt |
| Wetter | Name und Lage des Ortes und der Tag gehen an open-meteo.com, wenn du laut danach fragst |
| Suche nach einer neuen Version | An github.com; es wird nichts über dich gesendet, und am Computer lässt sie sich abschalten |
| Herunterladen der Modelle für die Sprachsteuerung | An huggingface.co, wenn du es verlangst |
| Senden von Sicherungen | An das Git-Repository, das du angibst, nur verschlüsselt; anfangs ausgeschaltet |
| Suche nach Skills und der GitHub-Auslöser | Deine Suchwörter oder der Name des beobachteten Repositorys gehen an github.com |
| Telegram | Was du und dein Bot schreiben, läuft über die Server von Telegram; anfangs ausgeschaltet |
| Discord-Status | Dass du Phoenix nutzt und wie viele Agenten arbeiten; anfangs ausgeschaltet |
| Die Telefon-App | Im selben Netzwerk direkt an deinen Computer, Ende-zu-Ende-verschlüsselt |

MCP-Server und Erweiterungen, die du hinzufügst, können sich mit eigenen Adressen verbinden. Phoenix kann nicht prüfen, wohin sie sich verbinden. Deine Einstellungen, Regeln und Chats kannst du verschlüsselt in einem Ordner deiner Wahl sichern. Auf Wunsch geht jede Sicherung zusätzlich in ein Git-Repository von dir. Außerdem kannst du alle Chats auf einmal als Markdown- oder reine Textdateien ausgeben. Der Vault gehört nicht zur Sicherung; er bleibt in seinem eigenen Ordner.

## Installation

Die Installationsdateien liegen auf der [Releases-Seite](../../../../releases): Das große Paket bringt die Modelle für die Sprachsteuerung mit (etwa 1,2 GB), beim kleinen lädst du sie im Programm herunter, wann du willst. Installiere eines der Pakete unter Windows 10 oder 11 und die App-Datei auf einem Telefon mit Android 9 oder neuer. Hast du eine passende Grafikkarte, kannst du in den Einstellungen ein weiteres Modell mit 1,9 GB herunterladen; Phoenix hört dich dann schneller und mit weniger Fehlern.

Die Programme der Agenten installiert Phoenix nicht selbst. Nach der Installation:

1. Installiere das Programm des Agenten, den du nutzen willst, von seiner eigenen Seite: [Claude Code](https://code.claude.com/docs/en/setup), [Codex CLI](https://developers.openai.com/codex/cli) oder [Antigravity CLI](https://antigravity.google/download). Für lokale Modelle reicht ein Server wie Ollama.
2. Öffne Phoenix und verbinde den Agenten. Du meldest dich im Fenster des Agenten selbst an; Phoenix sieht dein Passwort nicht.
3. Schreib deine erste Nachricht. Zum Sprechen schaltest du unter Einstellungen → Inselfenster die Option **Auf „Phoenix“ hören** ein.

Für macOS und Linux gibt es noch keine Pakete. Sprechen und die Bedienung des Computers funktionieren auf diesen beiden Systemen nicht. Phoenix sucht selbst nach einer neuen Version. Es installiert sie erst, wenn du „Aktualisieren“ sagst, und eine Datei, deren Signatur nicht geprüft ist, installiert es nie.

## Aus dem Quellcode bauen

Du brauchst:

- Rust 1.99. Die Version legt `rust-toolchain.toml` fest.
- Node 24.
- Einen C- und C++-Compiler. OpenSSL und whisper.cpp werden aus dem Quellcode gebaut, der erste Build dauert deshalb lange.
- Unter Windows Strawberry Perl. Das Perl, das mit Git kommt, kann OpenSSL nicht bauen. Sag vor dem Build in PowerShell, wo es liegt: `$env:OPENSSL_SRC_PERL = "C:/Strawberry/perl/bin/perl.exe"`.
- Unter Linux `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev` und `libxdo-dev`.

Im Hauptordner des Repositorys:

```sh
cd apps/desktop
npm ci --ignore-scripts
cd ../..
node tools/installer.mjs
```

Das Paket wird nach `apps/desktop/src-tauri/target/release/bundle` geschrieben. Unter Windows lädt der erste Build das Installationswerkzeug NSIS von github.com herunter.

Für die Tests führst du `cargo test --workspace --locked` im Hauptordner aus und `npm run typecheck`, `npm run lint` und `npm test` im Ordner `apps/desktop`. Der Quellcode der Telefon-App liegt im Ordner `apps/mobile`.

## Häufige Fragen

- **Kostet Phoenix etwas?** Nein. Für Claude, Codex und Gemini brauchst du ein eigenes Konto, und es gelten die Preise und Grenzen dieser Dienste. Lokale Modelle brauchen kein Konto.
- **Sieht es das Passwort meines Kontos?** Nein. Du meldest dich im Fenster des Agenten selbst an. Phoenix sieht und speichert deine Anmeldedaten nicht.
- **Ist das Mikrofon immer an?** Das Sprechen ist anfangs ausgeschaltet. Schaltest du es ein, bleibt das Mikrofon an und wartet auf das Wort „Phoenix“. Der Ton wird auf deinem Computer verarbeitet, eine Aufnahme wird nicht behalten. Mit der Taste auf der Insel schaltest du es jederzeit aus.
- **In welchen Sprachen kann ich sprechen?** Mit Phoenix und ins Mikrofon im Eingabefeld kannst du in den zehn Sprachen der Oberfläche sprechen. Das meiste, was sofort geschieht, etwa Erinnerungen, das Wetter und das Scrollen, gibt es auf Türkisch und Englisch; in den anderen Sprachen erledigt es der Agent.
- **Funktioniert es ohne Internet?** Der Chat mit einem lokalen Modell funktioniert ohne Internet. Auch die Modelle für die Sprachsteuerung brauchen keins, sobald sie heruntergeladen sind. Claude, Codex und Gemini brauchen es.
- **Kann ich mich von unterwegs mit dem Telefon verbinden?** Nein. Telefon und Computer müssen im selben Netzwerk sein.
- **Was, wenn ein Agent etwas kaputt macht?** In einem Ordner mit Git-Repository kannst du zu einem Kontrollpunkt zurückkehren. Geheime Dateien wie `.env` gehören nicht zu den Kontrollpunkten. In einem Ordner ohne Git-Repository werden keine Kontrollpunkte angelegt.

## Lizenz und Hinweise

Phoenix ist kostenlos, und der Quellcode ist offen, unter der [Apache License 2.0](../../LICENSE). Du darfst es nutzen, ändern und weitergeben. Der Name und das Logo von Phoenix gehören nicht zu dieser Lizenz.

Phoenix ist ein unabhängiges Projekt. Es arbeitet mit Claude Code, Codex und Gemini und steht in keiner Verbindung zu Anthropic, OpenAI oder Google. Namen und Logos gehören ihren Inhabern.

- Aus Sprache macht [Whisper](https://github.com/openai/whisper) Text; es läuft mit [whisper.cpp](https://github.com/ggml-org/whisper.cpp).
- Die Stimme von Phoenix erzeugt [Supertonic](https://github.com/supertone-inc/supertonic), die türkische Frauenstimme [EMA Lightning](https://huggingface.co/canberkkkkkk/ema-lightning). Diese Stimmen sind von einer KI erzeugt und dürfen nicht als Stimme eines echten Menschen ausgegeben werden. Die chinesische Stimme erzeugt [MeloTTS](https://github.com/myshell-ai/MeloTTS).
- Die Wetterdaten stammen von [Open-Meteo.com](https://open-meteo.com/).

Aus anderen Projekten übernommener Code und dessen Lizenzen stehen in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md). Die Lizenzen der Modelle für die Sprachsteuerung liegen im Ordner [licenses](../../licenses).
