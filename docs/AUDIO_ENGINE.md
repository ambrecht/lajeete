# Audio engine status

GENESIS 1 uses one original, pre-mixed 82-second stereo guide track. No music, protected source audio, external API or paid speech generation. Captions are original text from demo-shots.json. A deterministic script renders offline Flite slt guide narration plus procedural environmental noise and sparse footstep-like transients. The guide voice is provisional, not marketed as natural human speech. Audio track and cue JSON are bundled.

`ffmpeg` and Python 3 are needed only to regenerate; ordinary playback requires no external software. The verified encoded MP3 lasts ~82.077s (codec padding), 985278 bytes; decoded max -4.8 dB, mean -20.8 dB; source timeline ends at 82s. On user play, HTMLAudioElement starts and supplies currentTime. No autoplay. Audio loading pauses visual advancement; rejection/failure yields visible silent fallback and captions. Seeking updates audio and deterministic timeline; mute retains audio clock. No measured audio-device output synchronization under 50ms claim; future independent tracks, WebAudio offset calibration, fades/automation, VTT export/import and audio editing remain backlog.

## NOIR alternate narration (owner-selected default)
The original GUIDE remains bundled byte-for-byte, with its original synthetic
Flite voice and non-musical environmental bed. The default for The House of
Memory is now NOIR: original English narration from the owner-selected
Kokoro-82M v1.0 stock `af_nicole` voice, locally rendered without reference
voice recording, personal imitation, music, ambience, or external/paid
synthesis. The model/voice weights are Apache-2.0; the kokoro-onnx 0.7.0 wrapper
is MIT. No model or executable is redistributed; only the generated voice
output and provenance. All twelve original texts and exact GUIDE cue start
times are retained. The final two seconds remain silent, gapless decoded
duration exactly 82.0s; encoder container duration 82.056s. The bundled
1,149,164-byte MP3 has SHA-256
`424e29c56e96ccffe0f3f9b565b7e51bd1e612c702b579aceba0ed0ad2a193d6`.
See [cue metadata](../public/demo/audio/noir-track.json), including recorded
pace adaptation and source-master checks. The WAV is not bundled.
Audio output is synthetic stock narration, not a human actor or voice clone.
No subjective listening or physical-device synchronization guarantee is made.

The Cinema uses one native HTMLAudioElement and one transport; choosing
NOIR or GUIDE freezes the current scene/time, cancels superseded native
loads, changes only the soundtrack, restores the exact media seek, and
resumes only if already playing. Mute, rate, configured volume, captions,
photo/scene geometry, original transitions and 82s duration remain unchanged.
A selected-source load failure preserves the film in explicit silent
fallback, and selecting the other track can restore native playback.
The opt-in silent hybrid film remains silent. No upload or external service.

GENESIS 4.2 adds independent bounded Studio scene clips and optional global track, one native Web Audio clock with actual scheduled BufferSource/GainNode, seek intersection and cancellation, immutable local sources, strict V3 recipes and migration. Existing Cinema and legacy global-only Studio use native HTMLAudio unchanged. See [STUDIO_SCENE_AUDIO](STUDIO_SCENE_AUDIO.md) for admission, memory budget, test and timing limitations.
