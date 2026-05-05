import { useState } from 'react';
import { Download, Copy, CheckCircle2, ExternalLink, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useQRCode } from '../hooks/useQRCode';
import type { Table } from '@/types';

interface QRCodeCardProps {
  table: Table;
  orderUrl: string;
  size?: number;
  showActions?: boolean;
}

export function QRCodeCard({ table, orderUrl, size = 240, showActions = true }: QRCodeCardProps) {
  const { dataUrl, loading, error, regenerate, download, copyToClipboard } = useQRCode(orderUrl, {
    size,
  });

  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleDownload = () => {
    download(`table-${table.tableNumber}-qr`);
    toast.success(t('tables.toast.qrDownloaded'));
  };

  const handleCopy = async () => {
    try {
      await copyToClipboard();
      setCopied(true);
      toast.success(t('tables.toast.qrCopied'));
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error(t('tables.toast.qrCopyError'));
    }
  };

  const handleOpenLink = () => {
    window.open(orderUrl, '_blank');
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* QR Code Image */}
      <div className="relative">
        {loading ? (
          <div
            className="animate-pulse rounded-2xl bg-gray-200"
            style={{ width: size, height: size }}
          />
        ) : error ? (
          <div
            className="rounded-2xl bg-red-50 border-2 border-red-200 flex flex-col items-center justify-center gap-2 text-red-500"
            style={{ width: size, height: size }}
          >
            <AlertCircle className="w-10 h-10" />
            <p className="text-sm text-center px-4">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={regenerate}
              className="border-red-300 text-red-600"
            >
              {t('common.retry')}
            </Button>
          </div>
        ) : dataUrl ? (
          <img
            src={dataUrl}
            alt={t('tables.tableNumber', { number: table.tableNumber })}
            className="rounded-2xl border-2 border-gray-200 shadow-sm"
            style={{ width: size, height: size }}
          />
        ) : null}
      </div>

      {/* Table label */}
      <div className="text-center">
        <p className="font-bold text-gray-900 text-lg">
          {t('tables.tableNumber', { number: table.tableNumber })}
        </p>
        {table.location && <p className="text-sm text-gray-500">{table.location}</p>}
        <p className="text-xs text-gray-400 mt-1 font-mono break-all max-w-xs">{orderUrl}</p>
      </div>

      {/* Action buttons */}
      {showActions && (
        <div className="flex gap-2 flex-wrap justify-center">
          <Button
            size="sm"
            onClick={handleDownload}
            disabled={!dataUrl}
            leftIcon={<Download className="w-4 h-4" />}
          >
            {t('tables.downloadPng')}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void handleCopy();
            }}
            disabled={!dataUrl}
            leftIcon={
              copied ? (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              ) : (
                <Copy className="w-4 h-4" />
              )
            }
          >
            {copied ? t('tables.copied') : t('tables.copyImage')}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleOpenLink}
            leftIcon={<ExternalLink className="w-4 h-4" />}
          >
            {t('tables.testLink')}
          </Button>
        </div>
      )}
    </div>
  );
}
