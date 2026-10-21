**3\. Zeitplan und Aufgabenverteilung** 

**Rollen** 

Jede Rolle hat eine Stellvertretung, damit nichts blockiert. 

| Rolle  | Zuständig  | Hauptaufgaben  | Admin-Verantwortung  | Stellvertretung  |
| :---- | :---- | :---- | :---- | :---- |
| **Daten & Backend**  | \_\_\_\_\_\_\_\_\_\_  | Datencheck, Pipeline, Kennzahlen für den Expertenmodus, Supabase, Punkteberechnung, Rangliste  | Datenrechte, Zugänge, .env, Pipeline-Doku  | Frontend  |
| **Frontend**  | \_\_\_\_\_\_\_\_\_\_  | Einstieg, Team-Themes, zwei Ansichten, Challenge, Fan-Duell-Screen, Deployment  | GitHub-Repo, Branch-Regeln, README  | Daten & Backend  |
| **UX, Inhalte & Tests**  | Michael  | User Flow, Texte für Neuling und Experte, Spielregeln, Punktelogik, User Tests  | Testpersonen, Einwilligungen, Testprotokolle  | Präsentation & Business  |
| **Präsentation & Business**  | Adu  | Pitch, Slides aktualisieren, Livestream und Rechte klären, Termine mit Herrn Bünner  | Agorize, Abgabeanforderungen, Projektboard, Protokolle  | UX, Inhalte & Tests  |

 

**Meilensteine** 

| Datum  | Meilenstein  |
| :---- | :---- |
| **23.10.**  | User Flow für Einstieg und Moduswahl steht; Datencheck: welche Funktionen mit den vorhandenen Daten möglich sind  |
| **28.10.**  | Punktelogik, Fan-Duell und Kennzahlen pro Modus definiert; Must- und Nice-to-have-Liste final  |
| **30.10.**  | Zwei Screens (HCD-Neuling, Selects-Experte) auf derselben Spielsituation fertig  |
| **30.10.–3.11.**  | Nächster Termin mit Herrn Bünner: Vorstellung der zwei Screens, Entscheid über die MVP-Funktionen  |
| **9.11.**  | Alle Must-Funktionen durchklickbar, inkl. Challenge, Fan-Duell und Rangliste, erste Version online  |
| **10.–14.11.**  | Testrunde 2 mit der funktionierenden App  |
| **16.11.**  | Feature-Freeze: keine neuen Funktionen mehr  |
| **23.11.**  | Datencheck abgeschlossen, Präsentation fertig, Demo-Video aufgenommen, Probedurchläufe gemacht  |
| **24.11.**  | Abgabe auf Agorize (Deadline 25.11.)  |

 

**Zeitplan pro Rolle** 

| Woche  | Daten & Backend  | Frontend  | UX, Inhalte & Tests  | Präsentation & Business  |
| :---- | :---- | :---- | :---- | :---- |
| **Woche 1**  **20.–26.10.**  | Datencheck der Funktionen bis 23.10., Spielsituation Powerplay aus den Daten aufbereiten, JSON-Format festlegen, Supabase-Projekt anlegen  | Vite-Setup, Repo, Team-Themes (HCD, andere Teams, neutral), Einstieg mit Team- und Moduswahl  | User Flow Einstieg und Moduswahl bis 23.10., Testpersonen anfragen, Entwurf Spielregeln  | Kick-off, Projektboard, Livestream und Rechte bei Organisatoren anfragen, Termin mit Herrn Bünner vereinbaren  |
| **Woche 2**  **27.10.–2.11.**  | Kennzahlen für den Expertenmodus, Datenmodell, Punkteberechnung als Datenbankfunktion  | Zwei Ansichten der Spielsituation bis 30.10., Challenge-Ablauf mit Mock-Daten  | Punktelogik und Fan-Duell bis 28.10., Texte Neuling und Experte, Testrunde 1 (30.10.–2.11.)  | Must/Nice-Liste final bis 28.10., Präsentation der zwei Screens für Herrn Bünner, Protokoll  |
| **Woche 3**  **3.–9.11.**  | Teamwertung und Top-20-Rangliste, Realtime-Updates, Seed-Daten für die Demo  | Challenge an Supabase anbinden, Fan-Duell- und Rangliste-Screen, Regeln im Einstieg  | Feedback von Herrn Bünner und Runde 1 umsetzen, Regeln für Neulinge testen  | Präsentationsstruktur, Folie «Daten und Grenzen», Zwischenstand-Check  |
| **Woche 4**  **10.–16.11.**  | Datencheck aller Zahlen, Schutz gegen Mehrfachantworten prüfen; bei Zeit: Should-Funktionen  | Deployment, Mobile-Check; bei Zeit: Live-Simulation, Spannungskurve, Regel-Momente  | Testrunde 2 (10.–14.11.), Auswertung, Top-Probleme ans Team  | Ausblick Livestream und Live-Daten 2026, Abgabe-Checkliste, Abnahme vor Feature-Freeze  |
| **16.11.**  **Feature-Freeze**  | Keine neuen Funktionen  | Keine neuen Funktionen  | Keine neuen Funktionen  | Keine neuen Funktionen  |
| **Woche 5**  **17.–23.11.**  | Letzte Datenkorrekturen, Pipeline-README  | Bugfixing, UI-Polish, Demo-Video  | Testergebnisse für Folien aufbereiten (Bewertungen, Zitate, Vorher-Nachher)  | Slides mit echten Screenshots aktualisieren, Probedurchläufe, Sprechrollen  |
| **Puffer**  **24.–25.11.**  | Hotfixes  | Hotfixes, Link prüfen  | Unterstützung bei der Abgabe  | Abgabe am 24.11. (zweite Person kontrolliert), danach Retro  |

 

**4\. Aus dem Feedbackgespräch mit Herrn Bünner** 

**Getroffene Entscheidungen** 

| Nr.  | Entscheidung  | Verantwortlich  |
| :---- | :---- | :---- |
| **1**  | Zwei personalisierte Ansichten werden für den Prototyp entwickelt.  | Frontend, UX, Inhalte & Tests  |
| **2**  | Dieselbe Spielsituation wird in beiden Modi verwendet.  | Daten & Backend  |
| **3**  | Der Neulingsmodus erhält vereinfachte Erklärungen.  | UX, Inhalte & Tests  |
| **4**  | Der Expertenmodus zeigt zusätzliche Kennzahlen.  | Daten & Backend  |
| **5**  | Das Fan-Duell wird als bevorzugte Wettbewerbsform geprüft.  | UX, Inhalte & Tests mit Daten & Backend  |
| **6**  | Must-have-Funktionen werden zuerst umgesetzt.  | Gesamtes Team  |

 

**Offene Fragen** 

Zuständigkeiten und Termine sind ein Vorschlag passend zum Zeitplan. 

| Nr.  | Offene Frage  | Zuständig  | Termin  |
| :---- | :---- | :---- | :---- |
| **1**  | Darf der Livestream technisch und rechtlich integriert werden?  | Präsentation & Business  | 28.10. (abhängig von Organisatoren)  |
| **2**  | Wie genau funktioniert das Fan-Duell?  | UX, Inhalte & Tests mit Daten & Backend  | 28.10.  |
| **3**  | Wie werden individuelle Punkte zum Teamergebnis addiert?  | UX, Inhalte & Tests mit Daten & Backend  | 28.10.  |
| **4**  | Welche Kennzahlen erscheinen im Expertenmodus?  | Daten & Backend  | 28.10.  |
| **5**  | Welche Erklärungen benötigt der Neulingsmodus?  | UX, Inhalte & Tests  | 28.10.  |
| **6**  | Welche zwei Screens werden für die Präsentation gestaltet?  | Gesamtes Team  | 23.10.  |

 

**Aufgaben bis zum nächsten Treffen** 

| Aufgabe  | Verantwortlich  | Priorität  | Frist  | Status  |
| :---- | :---- | :---- | :---- | :---- |
| **User Flow für Einstieg und Moduswahl erstellen**  | UX, Inhalte & Tests  | Hoch  | 23.10.  | Offen  |
| **Prüfen, welche Funktionen mit den vorhandenen Daten möglich sind**  | Daten & Backend  | Hoch  | 23.10.  | Offen  |
| **Screen für HCD-Fan im Neulingsmodus gestalten**  | Frontend mit UX  | Hoch  | 30.10.  | Offen  |
| **Screen für anderen Fan im Expertenmodus gestalten**  | Frontend mit Daten & Backend  | Hoch  | 30.10.  | Offen  |
| **Punktelogik des Fan-Duells definieren**  | UX mit Daten & Backend  | Hoch  | 28.10.  | Offen  |
| **Livestream-Verfügbarkeit abklären**  | Präsentation & Business  | Hoch  | 28.10.  | Offen  |
| **Must-have und Nice-to-have finalisieren**  | Gesamtes Team  | Mittel  | 28.10.  | Offen  |

 

**Nächster Termin** 

| Angabe  | Information  |
| :---- | :---- |
| **Datum**  |  |
| **Uhrzeit**  | \_\_\_\_\_\_\_\_\_\_  |
| **Ziel**  | Vorstellung der zwei Screens und Entscheidung über die MVP-Funktionen  |

 

**User Tests** 

| Runde  | Zeitraum  | Testobjekt  | Ziel  |
| :---- | :---- | :---- | :---- |
| **Runde 1**  | 30.10.–2.11.  | Die zwei Screens und der Einstieg  | Verstehen Neulinge Aufgabe und Punkte? Ist die Expertenansicht spannend genug?  |
| **Runde 2**  | 10.–14.11.  | Funktionierende App mit Challenge und Fan-Duell  | Funktioniert der Ablauf? Ist die Teamwertung nachvollziehbar und motivierend?  |

 

* Testpersonen: erwachsene Fans, je etwa zwei bis drei Neulinge und Experten pro Runde, möglichst auch Fans anderer Teams und neutrale Fans.   
* Ablauf: 20–30 Minuten, konkrete Aufgaben, lautes Denken, Bewertung 1–5 für Verständlichkeit und Spass; vor Ort oder remote. Kurze Einwilligung, Ergebnisse anonymisiert. 

**Laufende Organisation** 

* Sync pro Woche, Projektboard aktuell halten, Blocker sofort melden.   
* Entscheidungslog und Protokolle der Gespräche

