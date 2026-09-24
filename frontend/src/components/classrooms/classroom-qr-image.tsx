"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function ClassroomQrImage({ value }: { value: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      margin: 1,
      width: 192,
      color: { dark: "#0f172a", light: "#ffffff" },
    }).then((url) => {
      if (!cancelled) {
        setDataUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [value]);

  if (!dataUrl) {
    return <p className="text-sm text-muted-foreground">Preparing QR code…</p>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt="QR code for this classroom. Scanning still requires a signed-in Class Representative."
      className="h-48 w-48 border border-border bg-white p-2"
    />
  );
}
