function element(id) {
  const node = document.getElementById('kineox-' + id);
  if (!node) throw new Error(`Missing Playground element: kineox-${id}`);
  return node;
}

function drawFilm(canvas, time = 0) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const t = time * Math.PI * 2 / 4;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#101c32');
  sky.addColorStop(0.68, '#8f767c');
  sky.addColorStop(1, '#da9b71');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const x = w * 0.69 + Math.sin(t) * w * 0.07;
  const y = h * 0.38 + Math.cos(t) * h * 0.025;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, h * 0.31);
  glow.addColorStop(0, '#f8d7a8');
  glow.addColorStop(0.35, '#e5a68188');
  glow.addColorStop(1, '#e5a68100');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath();
  ctx.arc(x, y, h * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = '#f9d7a5';
  ctx.fill();

  // Three parallax mountain silhouettes, drawn entirely in the browser.
  for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 15; i++) {
      const px = i * w / 15;
      const phase = i * 1.8 + layer * 2 + Math.sin(t) * (layer + 1) * 0.08;
      const py = h * (0.68 + layer * 0.085) - (Math.sin(phase) * 0.5 + 0.5) * h * 0.19;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = ['#655b72', '#344252', '#172932'][layer];
    ctx.fill();
  }
  ctx.fillStyle = '#e9ded0';
  ctx.font = `600 ${Math.round(h * 0.073)}px system-ui, sans-serif`;
  ctx.fillText('HORIZON', w * 0.07, h * 0.20);
  ctx.fillStyle = '#d9bfae';
  ctx.font = `${Math.round(h * 0.035)}px system-ui, sans-serif`;
  ctx.fillText('KINEOX / A STUDY IN MOTION', w * 0.073, h * 0.27);
  ctx.fillText('01 — ORIGINAL SILENT FILM', w * 0.073, h * 0.92);
}

function recordFilm(canvas, signal) {
  return new Promise((resolve, reject) => {
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      reject(new Error('This browser cannot record the sample. Choose a local MP4 or WebM instead.'));
      return;
    }
    const stream = canvas.captureStream(24);
    let recorder;
    try {
      const types = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'];
      const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 900000 } : {});
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      reject(error);
      return;
    }
    const chunks = [];
    let timer;
    let frame;
    let finished = false;
    let start = null;

    function cleanup() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      stream.getTracks().forEach((track) => track.stop());
      signal.removeEventListener('abort', abort);
    }
    function fail(error) {
      if (finished) return;
      finished = true;
      if (recorder.state !== 'inactive') recorder.stop();
      cleanup();
      reject(error);
    }
    function abort() { fail(new Error('Recording cancelled')); }
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => fail(new Error('Sample recording failed. Choose a local video.'));
    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      if (!blob.size) reject(new Error('No sample video was recorded.'));
      else resolve(blob);
    };
    function tick(now) {
      if (finished) return;
      if (start === null && Number.isFinite(now)) start = now;
      const elapsed = start === null || !Number.isFinite(now) ? 0 : Math.max(0, now - start) / 1000;
      drawFilm(canvas, elapsed);
      frame = requestAnimationFrame(tick);
    }
    try {
      recorder.start();
      frame = requestAnimationFrame(tick);
      timer = setTimeout(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      }, 4100);
    } catch (error) { fail(error); }
  });
}

export function run({ module, imports }) {

  const events = new AbortController();
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  drawFilm(canvas);
  const fileInput = element('file');
  fileInput.accept = 'video/*';
  let objectUrl = null;
  let disposed = false;
  let generation = 0;
  let recording = null;

  function message(text) {
    if (!disposed) element('status').textContent = text;
  }

  async function load(blob) {
    if (disposed) return;
    const previous = objectUrl;
    objectUrl = URL.createObjectURL(blob);
    try {
      await controller.setSource({ src: objectUrl, ...(blob.type ? { type: blob.type } : {}) });
      message('Source attached. Press Play. Actual codec support is browser-dependent.');
    } catch (error) {
      message(error.message);
    } finally {
      if (previous) URL.revokeObjectURL(previous);
    }
  }

  element('generate').addEventListener('click', async () => {
    recording?.abort();
    recording = new AbortController();
    const ticket = ++generation;
    element('generate').disabled = true;
    message('Recording the original four-second silent sample…');
    try {
      const blob = await recordFilm(canvas, recording.signal);
      if (ticket === generation && !disposed) await load(blob);
    } catch (error) {
      if (ticket === generation) message(error.message);
    } finally {
      if (!disposed && ticket === generation) element('generate').disabled = false;
    }
  }, { signal: events.signal });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    generation++;
    recording?.abort();
    element('generate').disabled = false;
    void load(file);
  }, { signal: events.signal });

  const host = element('host');
  const video = document.createElement('video');
  video.playsInline = true;
  video.poster = canvas.toDataURL('image/png');
  host.append(video);
  const controller = imports.core.createKineox(video);
  let view;
  function mount() {
    view?.destroy();
    view = module.mountShowcase(host, {
      controller,
      title: 'Horizon',
      presentation: { frame: element('presentation').value, fit: 'contain', aspectRatio: '16/9' }, theme: 'dark', preview: { mode: 'manual' }, interaction: { posterClick: 'play', controls: element('controls').value }, expand: { enabled: false },
    });
  }
  mount();
  for (const id of ['presentation', 'controls']) {
    element(id).addEventListener('change', mount, { signal: events.signal });
  }
  element('play').addEventListener('click', () => { controller.play().catch((error) => message(error.message)); }, { signal: events.signal });
  element('pause').addEventListener('click', () => controller.pause(), { signal: events.signal });
  const unsubscribe = controller.subscribe(() => {
    const snapshot = controller.getSnapshot();
    if (snapshot.error) message(snapshot.error.message);
  });
  return () => {
    disposed = true;
    recording?.abort();
    events.abort();
    unsubscribe();
    view?.destroy();
    video.pause();
    controller.destroy();
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
}
