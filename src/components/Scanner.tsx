import { useEffect, useRef, useState } from 'react';
import { Flashlight } from 'lucide-react';
import { BarcodeDetector as BarcodeDetectorPonyfill, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

/**
 * Schneller Barcode-Scanner:
 * - nutzt den eingebauten BarcodeDetector, wenn das Gerät ihn hat,
 *   sonst ZXing-C++ als WebAssembly (deutlich schneller als die JS-Variante)
 * - liest nur den Bereich im Rahmen aus (weniger Pixel = schneller)
 * - höhere Kameraauflösung + Dauer-Autofokus, damit auch kleine Codes klappen
 * Fallback: Code von Hand eintippen.
 */

// WASM-Datei aus dem eigenen Build laden statt vom CDN (funktioniert auch offline)
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

async function createDetector(): Promise<Detector> {
  const Native = (globalThis as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats();
      if (supported.includes('ean_13')) return new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
    } catch { /* weiter mit WASM */ }
  }
  return new BarcodeDetectorPonyfill({ formats: FORMATS as never });
}

/** Lädt den Decoder schon vorab, damit der erste Scan nicht warten muss. */
export function warmUpScanner() {
  createDetector().then((d) => {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    d.detect(c).catch(() => {});
  });
}

export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [torch, setTorch] = useState<{ on: boolean; track: MediaStreamTrack } | null>(null);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Kamera wird in diesem Browser nicht unterstützt. Gib den Code unten ein.');
        return;
      }
      try {
        const detectorP = createDetector();
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { focusMode?: string[]; torch?: boolean };
        if (caps.focusMode?.includes('continuous')) {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {});
        }
        if (caps.torch) setTorch({ on: false, track });

        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const detector = await detectorP;

        const tick = async () => {
          if (stopped) return;
          const vw = v.videoWidth, vh = v.videoHeight;
          if (vw && vh) {
            // Ausschnitt entspricht dem weißen Rahmen (80 % Breite, mittlere 45 % Höhe)
            const sw = vw * 0.8, sh = vh * 0.45;
            const scale = Math.min(1, 1000 / sw);
            canvas.width = Math.round(sw * scale);
            canvas.height = Math.round(sh * scale);
            ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
            try {
              const found = await detector.detect(canvas);
              const code = found.find((b) => /^\d{8,14}$/.test(b.rawValue))?.rawValue;
              if (code && !stopped) {
                stopped = true;
                navigator.vibrate?.(60);
                stream?.getTracks().forEach((t) => t.stop());
                onCode(code);
                return;
              }
            } catch { /* einzelnes Bild fehlgeschlagen – weiter */ }
          }
          requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setError('Kein Kamerazugriff. Erlaube die Kamera in den Einstellungen oder gib den Code unten ein.');
      }
    })();

    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  const toggleTorch = () => {
    if (!torch) return;
    const on = !torch.on;
    torch.track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).then(() => setTorch({ ...torch, on })).catch(() => {});
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {error ? (
        <div className="card center sub">{error}</div>
      ) : (
        <div className="scanner">
          <video ref={video} playsInline muted autoPlay />
          <div className="frame" />
          <div className="line" />
          {torch && (
            <button className="icon-btn" onClick={toggleTorch} aria-label="Licht" style={{ position: 'absolute', bottom: 14, right: 14, background: torch.on ? '#fff' : 'rgba(255,255,255,.5)' }}>
              <Flashlight size={18} />
            </button>
          )}
        </div>
      )}
      <p className="small muted center">Barcode waagerecht in den Rahmen halten, ca. 10–15 cm Abstand.</p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) onCode(manual.trim()); }}>
        <input className="input" inputMode="numeric" placeholder="Barcode eintippen" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" style={{ width: 'auto' }} type="submit">OK</button>
      </form>
    </div>
  );
}
