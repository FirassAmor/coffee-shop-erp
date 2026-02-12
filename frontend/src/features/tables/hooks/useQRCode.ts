import { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';

interface UseQRCodeOptions {
  size?: number;
  color?: string;
  backgroundColor?: string;
}

interface UseQRCodeResult {
  dataUrl: string | null;
  loading: boolean;
  error: string | null;
  regenerate: () => void;
  download: (filename?: string) => void;
  copyToClipboard: () => Promise<void>;
}

export function useQRCode(
  data: string | null,
  options: UseQRCodeOptions = {}
): UseQRCodeResult {
  const {
    size = 300,
    color = '#1a1a1a',
    backgroundColor = '#ffffff',
  } = options;

  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const generate = useCallback(async () => {
    if (!data) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const url = await QRCode.toDataURL(data, {
        width: size,
        margin: 2,
        color: {
          dark: color,
          light: backgroundColor,
        },
        errorCorrectionLevel: 'H',
      });

      setDataUrl(url);
    } catch (err) {
      setError('Failed to generate QR code');
      console.error('QR generation failed:', err);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version triggers manual regeneration
  }, [data, size, color, backgroundColor, version]);

  useEffect(() => {
    void generate();
  }, [generate]);

  const regenerate = () => {
    setVersion((v) => v + 1);
  };

  const download = (filename = 'qr-code') => {
    if (!dataUrl) {
      return;
    }

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyToClipboard = async () => {
    if (!dataUrl) {
      return;
    }

    const response = await fetch(dataUrl);
    const blob = await response.blob();
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
  };

  return { dataUrl, loading, error, regenerate, download, copyToClipboard };
}
