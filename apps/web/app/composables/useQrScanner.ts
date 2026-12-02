/**
 * Reads QR codes from the back camera. Uses the browser's BarcodeDetector where it exists (Chrome
 * on Android) and jsQR on a canvas elsewhere (Safari/iOS). The same text is reported at most once
 * every few seconds so a QR held in front of the camera does not fire repeatedly.
 */
type Detector = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };

export function useQrScanner(video: Ref<HTMLVideoElement | null>, onCode: (text: string) => void) {
  const active = ref(false);
  const error = ref('');
  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let detector: Detector | null = null;
  let jsQR: typeof import('jsqr').default | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let last = { text: '', at: 0 };

  async function start() {
    error.value = '';
    if (!navigator.mediaDevices?.getUserMedia) {
      error.value = 'Kamera tidak tersedia. Buka halaman ini lewat HTTPS di Chrome atau Safari.';
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch {
      error.value = 'Izin kamera ditolak. Izinkan kamera untuk halaman ini, lalu coba lagi.';
      return;
    }
    const el = video.value;
    if (!el) return stop();
    el.srcObject = stream;
    el.setAttribute('playsinline', '');
    await el.play().catch(() => undefined);

    const Native = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (Native) {
      try {
        detector = new Native({ formats: ['qr_code'] });
      } catch {
        detector = null;
      }
    }
    if (!detector) jsQR = (await import('jsqr')).default;
    active.value = true;
    loop();
  }

  async function readFrame(el: HTMLVideoElement): Promise<string | null> {
    if (detector) {
      const codes = await detector.detect(el).catch(() => []);
      return codes[0]?.rawValue ?? null;
    }
    if (!jsQR || !el.videoWidth) return null;
    // A 640px wide frame is plenty for a QR held at arm's length and keeps phones cool.
    const scale = Math.min(1, 640 / el.videoWidth);
    const w = Math.round(el.videoWidth * scale);
    const h = Math.round(el.videoHeight * scale);
    canvas ??= document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(el, 0, 0, w, h);
    return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
  }

  function loop() {
    timer = setTimeout(async () => {
      const el = video.value;
      if (!active.value || !el) return;
      const text = el.readyState >= 2 ? await readFrame(el) : null;
      const now = Date.now();
      if (text && (text !== last.text || now - last.at > 3000)) {
        last = { text, at: now };
        onCode(text);
      }
      if (active.value) loop();
    }, 200);
  }

  function stop() {
    active.value = false;
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    if (video.value) video.value.srcObject = null;
  }

  onBeforeUnmount(stop);
  return { active, error, start, stop };
}
