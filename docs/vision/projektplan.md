**Hitsch Fan Quest** 

Projektplan Team 1 · Spengler Cup Data Hack Challenge 2026 

FH Graubünden · Stand: 20\. Oktober 2026 · Abgabe auf Agorize: 24\. November 2026 (Deadline 25.11.) 

Hitsch Fan Quest ist eine Web-App für die Live-Spiele 2026\. Sie erklärt Fans, warum eine Szene, eine Regel oder ein Spieler wichtig war, und passt sich an das unterstützte Team und das Wissensniveau an. Der Prototyp nutzt die echten Wisehockey-Daten des Finals 2025 (U.S. Collegiate Selects – HC Davos 3:6). 

**1\. Tech Stack** 

Fan-Duell und Top-20-Rangliste brauchen gemeinsame Daten über alle Geräte hinweg. Deshalb kommt ein schlankes Backend dazu. Die Spieldaten des Finals rechnet die Pipeline weiterhin vorab und liefert sie als JSON-Dateien aus. 

| Bereich  | Technologie  | Begründung  |
| :---- | :---- | :---- |
| **Frontend**  | React \+ Vite \+ TypeScript  | Schnelles Setup, Typensicherheit bei vier Personen im selben Code  |
| **Styling und Team-Themes**  | Tailwind CSS mit CSS-Variablen pro Team  | Farbschema wechselt mit der Teamwahl: HCD, andere Teams, neutrales Turnierdesign  |
| **Routing**  | React Router  | Einstieg, Challenge, Fan-Duell, weitere Bereiche  |
| **Charts**  | Recharts  | Kennzahlen im Expertenmodus, Spannungskurve  |
| **Eisfeld**  | SVG (optional Framer Motion)  | Spielsituation an den gemessenen Positionen zeigen  |
| **Backend und Datenbank**  | Supabase (PostgreSQL, Realtime)  | Fan-Duell und Rangliste live über alle Geräte, ohne eigenen Server zu betreiben  |
| **Sitzung ohne Konto**  | Supabase Anonymous Sign-in  | Spitzname statt E-Mail, trotzdem eine Antwort pro Person und Challenge  |
| **Punkteberechnung**  | Datenbankfunktion in Supabase  | Punkte werden auf dem Server berechnet, nicht im Browser: schützt vor Manipulation  |
| **Datenpipeline**  | Python (pandas)  | Wisehockey-Events und Spielerstatistik → JSON pro Screen  |
| **Deployment**  | Vercel oder Netlify (Frontend), Supabase (Backend)  | Kostenlose Stufen reichen, klickbarer Link für die Jury  |
| **Zusammenarbeit**  | GitHub, GitHub Projects oder Notion  | Ein Branch pro Feature, kurze Pull Requests, main bleibt deploybar  |

Alternative, falls das Team lieber selbst programmiert: FastAPI mit PostgreSQL auf Render. Das bedeutet mehr Aufwand für Sitzungen, Echtzeit-Updates und Deployment. 

**Datenmodell (Entwurf)** 

| Tabelle  | Inhalt  |
| :---- | :---- |
| **fans**  | Sitzungs-ID, Spitzname, gewähltes Team, Wissensniveau  |
| **challenges**  | Frage, Antwortoptionen, richtige Antwort, Spielsituation, Zeitfenster  |
| **answers**  | Fan, Challenge, Antwort, Zeitpunkt; nur eine Antwort pro Fan und Challenge  |
| **team\_scores (Ansicht)**  | Teamwertung und Top 20 pro Team, berechnet aus den Antworten  |

**Technische Hinweise** 

* Das JSON-Format für die Spielsituation früh festlegen: Dann arbeiten Pipeline und Frontend parallel.   
* Rohdaten nicht ins öffentliche Repo, falls die Nutzungsbedingungen von Wisehockey das nicht erlauben; Zugangsdaten nur in .env-Dateien.   
* Für die Demo ein Seed-Script mit Beispiel-Fans, damit Fan-Duell und Rangliste nicht leer sind. Beispielwerte im Screen als solche markieren.   
* Demo-Video als Backup, falls der Live-Link bei der Jury nicht lädt. 

**2\. Anforderungen und Priorisierung** 

**Vorgaben aus dem Feedbackgespräch (14.10.)** 

* **Personalisierter Einstieg:** Team (HC Davos, anderes Spengler-Cup-Team, neutraler Fan) und Wissensniveau (Neuling, Experte). Farbschema und Inhalte passen sich an.   
* **Zwei Ansichten demonstrieren:** HCD-Fan im Neulingsmodus und Fan eines anderen Teams im Expertenmodus, wenn möglich mit derselben Spielsituation.   
* **Punkte und Wettbewerb:** rein individuelle Punkte sind manipulierbar; Fan-Duell zwischen Teams prüfen, individuelle Punkte zählen zum Teamergebnis, Top 20 pro Team, einfach und transparent.   
* **Regeln und Benutzerführung:** Was ist die Aufgabe? Wie gebe ich eine Antwort ab? Wie werden Punkte berechnet? Wie helfe ich meinem Team?   
* **Spielrahmen:** Einladungen oder Spielgruppen als Option; Livestream technisch und rechtlich klären. 

**Funktionale Anforderungen** 

Priorisierung nach MoSCoW: Must \= ohne das ist der Prototyp nicht abgabefähig, Should \= wichtig, aber verzichtbar, Could \= nur bei freier Zeit, Won’t \= bewusst ausserhalb des Scopes. Quelle: FG \= Feedbackgespräch, S5 \= Slides v5. 

| ID  | Anforderung  | Priorität  | Quelle  | Rolle  |
| :---- | :---- | :---- | :---- | :---- |
| **F1**  | Einstieg mit Teamwahl: HC Davos, anderes Spengler-Cup-Team, neutraler Fan  | Must  | FG  | Frontend, UX  |
| **F2**  | Wahl des Wissensniveaus: Neulingsmodus oder Expertenmodus  | Must  | FG, S5  | Frontend, UX  |
| **F3**  | Teambezogenes Farbschema (HCD, andere Teams, neutrales Turnierdesign)  | Must  | FG  | Frontend  |
| **F4**  | Zwei personalisierte Ansichten auf derselben Spielsituation  | Must  | FG  | alle  |
| **F5**  | Eine vollständig funktionierende Challenge: Aufgabe, Antwort, Auflösung, Punkte  | Must  | FG  | Frontend, Daten & Backend  |
| **F6**  | Verständliche Spielregeln im Einstieg (vier Leitfragen)  | Must  | FG  | UX  |
| **F7**  | Einfache, transparente Punkteberechnung, serverseitig  | Must  | FG  | Daten & Backend  |
| **F8**  | Fan-Duell bzw. Teamwertung: individuelle Punkte zählen fürs Team  | Must  | FG  | Daten & Backend, Frontend  |
| **F9**  | Top-20-Rangliste pro Team (laut Gespräch eher Must, im Team bestätigen)  | Must  | FG  | Daten & Backend, Frontend  |
| **F10**  | Datenpipeline: Final-Daten → JSON für die Spielsituation und Kennzahlen  | Must  | S5  | Daten & Backend  |
| **F11**  | Deployte, klickbare Web-App, mobile-first  | Must  | FG, S5  | Frontend  |
| **F12**  | Live-Simulation des Finals mit Spieluhr und Ticker  | Should  | S5  | Frontend  |
| **F13**  | Spannungskurve (xG) als Live-Statistik  | Should  | S5 (FG: Nice-to-have)  | Daten & Backend, Frontend  |
| **F14**  | Regel-Momente: Hockeyregeln im Moment erklärt  | Should  | S5  | UX, Frontend  |
| **F15**  | Unsichtbare Arbeit: wichtige Spieler ohne Tor  | Should  | S5  | Daten & Backend, Frontend  |
| **F16**  | Was wäre, wenn …?: Tabellenrechner nach Reglement  | Should  | S5  | Frontend  |
| **F17**  | Suche über Spieler, Momente und Begriffe  | Should  | S5  | Frontend  |
| **F18**  | Replay als Animation auf dem Eisfeld  | Could  | S5 (FG: zusätzliche Animationen)  | Frontend, Daten & Backend  |
| **F19**  | Weitere Spielmodi: Build Your Shift, Player Duel, Break Mode  | Could  | S5, FG  | Frontend  |
| **F20**  | Einladungsfunktion bzw. Spielgruppen  | Could  | FG  | Daten & Backend, Frontend  |
| **F21**  | Badges, Cup-Datenpass, Mein Rückblick  | Could  | FG, S5  | Frontend, UX  |
| **F22**  | Community-Missionen  | Could  | FG  | UX  |
| **F23**  | Erweiterte Personalisierung  | Could  | FG  | Frontend  |
| **F24**  | Livestream-Integration (bis zur rechtlichen Klärung)  | Won’t  | FG  | –  |
| **F25**  | Login mit E-Mail, echte Preise, Spielerfotos  | Won’t  | S5  | –  |

 

Wichtig: Die Slides v5 zeigtmehr Funktionen, als das Feedbackgespräch als Must festlegt. Zuerst entstehen Einstieg, die zwei Ansichten, eine Challenge und das Fan-Duell. Die übrigen Screens aus v5 folgen nur, wenn die Must-Punkte stehen. 

**Nicht-funktionale Anforderungen** 

| ID  | Anforderung  | Priorität  |
| :---- | :---- | :---- |
| **N1**  | Datentreue: Jede Zahl stammt aus den Final-Daten oder dem Reglement, Beispielwerte sind markiert  | Must  |
| **N2**  | Fairness: eine Antwort pro Fan und Challenge, Punkte serverseitig berechnet, Teamwertung schwer manipulierbar  | Must  |
| **N3**  | Transparenz: Punkteregeln jederzeit sichtbar und in einem Satz erklärbar  | Must  |
| **N4**  | Kein Konto mit E-Mail; nur Spitzname, Team und Wissensniveau werden gespeichert  | Must  |
| **N5**  | Mobile-first: bedienbar auf dem Handy neben dem Fernseher oder im Stadion  | Must  |
| **N6**  | Rechte: keine Spielerfotos; Maskottchen, Logos, Teamfarben, Wisehockey-Daten und Livestream mit Organisatoren geklärt  | Must  |
| **N7**  | Verständlichkeit: Neulinge verstehen Aufgabe und Punkte ohne Hilfe (im User Test geprüft)  | Must  |
| **N8**  | Dokumentation: README, reproduzierbare Pipeline  | Should  |

**Vorschlag: gemeinsame Spielsituation für beide Ansichten** 

Die Powerplay-Szene im 1\. Drittel des Finals eignet sich gut: Strafe gegen Aiden Fink (Slashing, 11:12), drei Sekunden später das 1:0 durch Asplund (11:15). Sie enthält eine Regel, eine klare Folge und eine natürliche Vorhersage-Challenge. Weil beide Teams im Spiel stehen, kann die Expertenansicht die Szene aus Sicht der Selects zeigen. 

| Aspekt  | HCD-Fan, Neulingsmodus  | Selects-Fan, Expertenmodus  |
| :---- | :---- | :---- |
| **Farbschema**  | HCD (Navy und Gold)  | Teamfarben der Selects oder neutrales Turnierdesign  |
| **Ton**  | Emotional, Hitsch fiebert mit  | Sachlich und analytisch  |
| **Erklärung**  | Kurz, ohne Fachbegriffe: Ein Gegner sitzt 2 Minuten draussen, Davos hat einen Spieler mehr  | Mit Fachbegriffen: Slashing, Powerplay 5 gegen 4, Regelbezug im Reglement  |
| **Kennzahlen**  | Wenige: Spielstand, Spieler auf dem Eis  | Detailliert: xG des Schusses, Schussposition, Formation, Vergleichswerte aus dem Spiel (alle aus den Daten)  |
| **Challenge**  | Gleiche Frage: Trifft Davos im Powerplay?  | Gleiche Frage, gleiche Punkte  |
| **Beitrag fürs Team**  | Punkte zählen für das Team HC Davos  | Punkte zählen für das Team der Selects  |

 

**Vorschlag: Punktelogik und Fan-Duell** 

Entwurf als Grundlage für die offenen Fragen 2 und 3\. Ziel: in einem Satz erklärbar und schwer zu manipulieren. 

| Regel  | Vorschlag  |
| :---- | :---- |
| **Punkte pro Challenge**  | Richtige Antwort: 10 Punkte. Antwort abgegeben, aber falsch: 2 Punkte fürs Mitmachen.  |
| **Eine Antwort**  | Pro Fan und Challenge nur eine Antwort, nur bis zur Auflösung möglich.  |
| **Teamwertung**  | Durchschnittliche Punkte pro aktivem Fan eines Teams. So gewinnt nicht automatisch das Team mit den meisten Fans, und Mehrfachkonten bringen wenig.  |
| **Top 20 pro Team**  | Die 20 Fans mit den meisten Punkten pro Team; bei Gleichstand zählt, wer die Punkte früher erreicht hat.  |
| **Neutrale Fans**  | Spielen mit, sammeln Punkte in einer eigenen Rangliste, zählen aber für kein Team.  |
| **Gleiche Chancen**  | Neulinge und Experten beantworten dieselbe Frage und bekommen gleich viele Punkte; nur die Erklärung unterscheidet sich.  |
| **Satz für den Einstieg**  | «Beantworte Fragen zum Spiel, sammle Punkte und hilf deinem Team im Fan-Duell.»  |

   
