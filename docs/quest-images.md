# Quest-Bilder

Alle sechs Teamordner (`hcd`, `scl`, `man`, `usc`, `fhc`, `ilv`) und
`neutral` unter `frontend/public/images/quest/` verwenden dieselben 14 Dateien:

```
<team oder neutral>/
  home_challenges.jpg
  home_match-center.jpg
  home_your_team.jpg
  home_leaderboard.jpg
  leaderboard.jpg
  beginner.jpg
  expert.jpg
  challenges/
    prediction.jpg
    goalornot.jpg
    tempocheck.jpg
    ruleflash.jpg
    periodquiz.jpg
    fanduel.jpg
    gamechronicle.jpg
```

Die vier `home_`-Bilder gehören zu den Homepage-Kacheln. Der Fanpass verwendet zusätzlich
`home_your_team.jpg`. About zeigt Hitsch statt eines Fotos.
`leaderboard.jpg` ist das breite Banner im Leaderboard. Die beiden Level-Bilder
und die sieben einzelnen Challenge-Bilder haben jeweils ihre eigene Zuordnung.

`frontend/src/lib/questPhotos.ts` enthält die zentrale Zuordnung. Ohne gewähltes
Team wird `neutral` verwendet. Bei einem fehlenden Teambild folgt das entsprechende
Neutral-Bild; erst danach folgt das bisherige Landingpage-Ersatzbild.

Die Dateien müssen echte JPEGs sein. Eine TIFF-, WebP- oder AVIF-Datei wird durch
Umbenennen in `.jpg` nicht zu einer JPEG-Datei. Die aktuellen Uploads wurden bei
Bedarf ohne Größen- oder Ausschnittsänderung ins JPEG-Format übertragen.

`.gitkeep` war lediglich eine Platzhalterdatei, damit Git einen noch leeren Ordner
speichert. In diesen befüllten Bildordnern wird sie nicht benötigt.

Die Homepage-Kacheln behalten ihr Hochformat (3:4). Die Darstellung füllt die
Kachel automatisch proportional aus und richtet den Ausschnitt oben aus.
Ein manueller Zuschnitt der Quelldateien ist dafür nicht nötig; die Originale
werden beim Anzeigen nicht verändert.
