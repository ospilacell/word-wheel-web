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

- Level completion: `transisi_level.mp3` plays first, followed immediately by `efek_suara_kemenangan.mp3`.
- Correct answer: `sound_effect_benar.mp3`.
- Wrong answer: `sound_effect_salah.mp3`.
- The original `crowd-cheer` and `crowd-uuh` files remain in the repository but are no longer selected by the current runtime audio map.
- The four new MP3 files were supplied by the project owner and are stored unchanged.

The existing shared speech/SFX handoff remains in place. Human SFX starts only when the speech queue is idle; the two level-completion clips play sequentially in the same SFX slot. HOST LIVE is checked immediately after the full sequence finishes. If an MP3 fails to play, the existing synthesized cue is used as a fallback. No visual, TikTok/WebSocket, HOST AI phrase, speech priority, cooldown, or watchdog settings are changed.
