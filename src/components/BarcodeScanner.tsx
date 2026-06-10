"use client";
import { useEffect, useRef } from "react";

// Webcam barcode/QR scanner. Loads html5-qrcode dynamically (browser only).
export default function BarcodeScanner({
  onResult, onClose,
}: { onResult: (text: string) => void; onClose: () => void }) {
  const ref = useRef<any>(null);

  useEffect(() => {
    let scanner: any;
    let cancelled = false;
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      scanner = new Html5Qrcode("scanner-region");
      ref.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 150 } },
        (decoded: string) => { onResult(decoded); stop(); },
        () => {}
      );
    })().catch(() => {});
    const stop = async () => { try { await scanner?.stop(); } catch {} };
    return () => { cancelled = true; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/70 p-4">
      <div id="scanner-region" className="w-full max-w-md overflow-hidden rounded-xl bg-black" />
      <button onClick={onClose} className="mt-4 rounded-lg bg-white px-6 py-2 font-medium">
        ✕
      </button>
    </div>
  );
}
