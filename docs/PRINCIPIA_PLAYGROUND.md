# Kineox Playground

Cinematic video, native player, showcase and headless playback laboratory.

- **Cinematic Studio** — Original silent cinematic sample and local video playback through the headless controller.
- **Playback State Inspector** — Inspect the real playback state, source revision, capabilities and errors as media changes.
- **Player Studio** — Mount the real Kineox player with a borrowed controller and local media.
- **Showcase Studio** — Mount the real Kineox showcase with a borrowed controller and local media.

**Media permission:** Principia 0.24.3 names its local blob-media opt-in “Enable local audio.” All four examples declare `localAudio: true`; the visitor must explicitly approve it before the preview runs. No policy changes, remote media URLs, file uploads, or autoplay. Select Generate silent sample to record the original canvas artwork (around four seconds), then press Play. If recording is unavailable or a recorded WebM has no seekable duration, choose a local MP4/WebM with a supported codec. Fullscreen/PiP and Showcase expansion are intentionally not requested in the sandbox. Native examples use a compact local stylesheet, not the package’s official CSS. For native styling and fullscreen use the existing repository demo (`npm run build && npm run demo`).

## Local verification

```bash
node scripts/verify-principia-kineox.mjs
CHECK_DIR=$(mktemp -d)
npm install --prefix "$CHECK_DIR" --no-save --ignore-scripts @blcklab/kineox@0.1.0-rc.2
node scripts/verify-principia-kineox.mjs "$CHECK_DIR/node_modules"
```

Run every example in Principia before publishing portfolio screenshots. The static checks do not establish live package or browser compatibility.
