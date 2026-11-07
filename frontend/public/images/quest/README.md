# Quest dashboard images

Add four JPEG files per team. The dashboard loads the selected team's images automatically.

| Folder | Team |
| --- | --- |
| hcd | HC Davos |
| scl | SCL Tigers |
| man | Adler Mannheim |
| usc | U.S. Collegiate Selects |
| fhc | Frölunda HC |
| ilv | Ilves Tampere |

Use these exact filenames inside each team folder:

- `challenges.jpg` — player/action photograph (card 01)
- `match-center.jpg` — arena/game photograph (card 02)
- `your_team.jpg` — team/celebration photograph (card 03)
- `leaderboard.jpg` — fans/crowd photograph (card 04)

Recommended: portrait images, at least 900 × 1200 px, JPEG, ideally under 500 KB each.
Keep important subjects near the centre: cards crop responsively with object-fit: cover.
Missing images fall back to the existing landing-page card photographs.

## Shared team imagery

The same four homepage photographs are reused throughout the Quest:

- Challenges: action (`challenges.jpg`), fans (`leaderboard.jpg`), team (`your_team.jpg`) and arena (`match-center.jpg`).
- About: the arena photograph, displayed in its original portrait format.
- Fan Pass: the team photograph as its background.
- Knowledge Level: fans for Beginner, arena for Expert.
- Leaderboard banner: the fans photograph.

`src/components/QuestPhoto.tsx` owns the mapping and neutral guest fallbacks. No additional files are required for these pages.
