# Scene clips

The video clips of the game scenes are not part of the public repository.

`scripts/cut_clips.sh` cuts them from a match video: for every shot a question clip
(`<scene>_frage.mp4`, up to just before the shot, without sound) and a reveal clip
(`<scene>_aufloesung.mp4`), plus `manifest.json` with period, clock, result and xG of
each scene. With these files in this folder, the Goal or Not and Tempo Check rounds can be
built and the backend serves the clips.
