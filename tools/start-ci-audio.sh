#!/usr/bin/env bash
set -euo pipefail
# CI-only private real PulseAudio device. No browser flags, clock mocking,
# hardware or network audio. Existing runner device is not modified.
: "${RUNNER_TEMP:?CI runner temp required}"
: "${GITHUB_ENV:?GitHub Actions environment file required}"
if ! command -v pulseaudio >/dev/null || ! command -v pactl >/dev/null; then
  sudo apt-get install -y --no-install-recommends pulseaudio pulseaudio-utils
fi
runtime=$(mktemp -d "$RUNNER_TEMP/pm-audio.XXXXXX")
chmod 700 "$runtime"
export XDG_RUNTIME_DIR="$runtime"
unset PULSE_SERVER
mkdir -m 700 "$runtime/pulse"
# -n disables the normal machine/device discovery modules; only a private
# native Unix protocol and stereo 48 kHz null output are loaded. Same-user auth.
pulseaudio -n --start --fail=true --exit-idle-time=-1 --log-target="file:$runtime/pulse.log" \
  --load="module-native-protocol-unix socket=$runtime/pulse/native" \
  --load="module-null-sink sink_name=pm_ci_audio rate=48000 channels=2"
export PULSE_SERVER="unix:$runtime/pulse/native"
pactl info
pactl set-default-sink pm_ci_audio
pactl list short sinks
pactl get-default-sink | grep -Fx pm_ci_audio
printf 'PULSE_SERVER=%s\nPM_CI_AUDIO_SERVER=%s\n' "$PULSE_SERVER" "$PULSE_SERVER" >> "$GITHUB_ENV"
