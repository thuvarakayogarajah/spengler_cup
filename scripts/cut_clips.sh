#!/bin/bash
# Schneidet fuer jeden Schuss einen Frage- und einen Aufloesungs-Clip aus dem Spielvideo.
#
# Aufruf: scripts/cut_clips.sh <video.mp4> <timestamp.txt> [ausgabeordner]
#
# timestamp.txt: Kopfzeile "Period,MatchClock,ShotResult,ShotXG,video_hms", video_hms im Format "0 days HH:MM:SS".
# Schuesse ohne xG-Wert werden uebersprungen.
#
# Der Timestamp in video_hms liegt ca. 41 s vor dem echten Videozeitpunkt (geprueft ueber die Spielzeit-Anzeige
# im Video, in allen drei Dritteln gleich). Der Schuss selbst faellt ca. 1 s vor dem korrigierten Timestamp.
# Daraus folgt OFFSET=40: Schusszeitpunkt = video_hms + 40 s.
#
#   <name>_frage.mp4       PRE Sekunden bis zum Schuss, ohne Ton (Tonspur wuerde das Ergebnis verraten)
#   <name>_aufloesung.mp4  POST Sekunden ab dem Schuss, mit Ton

set -euo pipefail

VIDEO=${1:?Video fehlt}
TIMESTAMPS=${2:?timestamp.txt fehlt}
OUT=${3:-clips}

OFFSET=${OFFSET:-40}
PRE=${PRE:-8}
POST=${POST:-6}
JOBS=${JOBS:-4}

mkdir -p "$OUT"

cut_one() {
  local period=$1 clock=$2 result=$3 secs=$4
  local name shot
  name=$(printf "p%s_%04d_%s" "$period" "$clock" "${result,,}")
  shot=$((secs + OFFSET))
  ffmpeg -v error -y -ss $((shot - PRE)) -i "$VIDEO" -t "$PRE" -an \
    -c:v libx264 -preset veryfast -crf 23 -movflags +faststart "$OUT/${name}_frage.mp4"
  ffmpeg -v error -y -ss "$shot" -i "$VIDEO" -t "$POST" \
    -c:v libx264 -preset veryfast -crf 23 -c:a aac -movflags +faststart "$OUT/${name}_aufloesung.mp4"
}
export -f cut_one
export VIDEO OUT OFFSET PRE POST

tail -n +2 "$TIMESTAMPS" | tr -d '\r' \
  | awk -F, '$4 != "" {split($5, a, " "); split(a[3], t, ":"); print $1, $2, $3, t[1]*3600 + t[2]*60 + t[3]}' \
  | xargs -P "$JOBS" -L 1 bash -c 'cut_one "$0" "$1" "$2" "$3"'
