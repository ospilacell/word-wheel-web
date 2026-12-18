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

Event routing:
- Correct answer: one of three crowd-cheer recordings, selected at random.
- Wrong answer: one of two crowd "uuuh" reactions, selected at random.
- Gift and bonus gift: crowd-cheer recordings.
- Level completion: crowd-cheer recording; the existing synthesized fanfare remains as fallback/support.
- Wheel spin/stop and category transition keep their existing synthesized effects.

The existing shared speech/SFX handoff remains in place. Human SFX only starts when the speech queue is idle; when a human clip ends, the existing speech queue is checked before another SFX is played.
