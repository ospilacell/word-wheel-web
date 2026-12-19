# Human SFX credits

The recordings in `assets/audio/human/` are real crowd/voice recordings, not synthesized TTS.

| File | Original source file | Creator | License |
|---|---|---|---|
| `crowd-cheer-1.mp3` | `torcida-gol-1.mp3` | Gregor Quendel | CC BY 4.0 |
| `crowd-cheer-2.mp3` | `torcida-gol-2.mp3` | Gregor Quendel | CC BY 4.0 |
| `crowd-cheer-3.mp3` | `torcida-gol-3.mp3` | Gregor Quendel | CC BY 4.0 |
| `crowd-uuh-1.mp3` | `torcida-uuh-1.mp3` | AuraVoice | CC0 1.0 |
| `crowd-uuh-2.mp3` | `torcida-uuh-2.mp3` | AuraVoice | CC0 1.0 |

Sources:
- "Free Crowd Cheering Sounds" by Gregor Quendel, OpenGameArt: https://opengameart.org/content/free-crowd-cheering-sounds
- "oooooooooooooo" by AuraVoice, OpenGameArt: https://opengameart.org/content/oooooooooooooo
- Original source attribution/license records were documented in the Soccermon project credits: https://github.com/miguel20br/soccermon/blob/main/CREDITS.md

The crowd-cheer recordings are redistributed under CC BY 4.0 with creator and source attribution. The crowd-uuh recordings are CC0. No edits to the source recordings are made in this integration.

## Runtime routing verified in `index.html`

- Level completion: one of the three `crowd-cheer` MP3 files is selected at random through `wwHumanSfxFiles.levelComplete`.
- Correct answer: a short synthesized bell cue (higher pitch).
- Wrong answer: a short synthesized bell cue (lower pitch).
- The two `crowd-uuh` MP3 files are present in the repository but are not referenced by the current runtime audio map.
- The correct/wrong answer cues are not routed through the human MP3 library.

The existing shared speech/SFX handoff remains in place. Human SFX only starts when the speech queue is idle; when a human clip ends, the existing speech queue is checked before another SFX is played. This documentation update does not change application code, audio files, audio queue behavior, HOST AI, or TikTok/WebSocket integration.
