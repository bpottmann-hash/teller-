import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

/**
 * Barcode-Scanner über die Rückkamera. Funktioniert in Safari und als
 * Home-Bildschirm-App (HTTPS nötig). Fallback: Code von Hand eintippen.
 */
export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');

  useEffect(() => {
    let controls: IScannerControls | undefined;
    let stopped = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Kamera wird in diesem Browser nicht unterstützt. Gib den Code unten ein.');
      return;
    }
    reader
      .decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video.current!, (result) => {
        if (result && !stopped) {
          stopped = true;
          navigator.vibrate?.(60);
          controls?.stop();
          onCode(result.getText());
        }
      })
      .then((c) => {
        controls = c;
        if (stopped) c.stop();
      })
      .catch(() => setError('Kein Kamerazugriff. Erlaube die Kamera in den Einstellungen oder gib den Code unten ein.'));

    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [onCode]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {error ? (
        <div className="card center sub">{error}</div>
      ) : (
        <div className="scanner">
          <video ref={video} playsInline muted />
          <div className="frame" />
          <div className="line" />
        </div>
      )}
      <p className="small muted center">Halte den Barcode in den Rahmen – er wird automatisch erkannt.</p>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) onCode(manual.trim()); }}>
        <input className="input" inputMode="numeric" placeholder="Barcode eintippen" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" style={{ width: 'auto' }} type="submit">OK</button>
      </form>
    </div>
  );
}
