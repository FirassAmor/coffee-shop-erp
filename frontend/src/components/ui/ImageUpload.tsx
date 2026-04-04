import { useState, useRef, useCallback } from 'react';
import { Upload, X, Image as ImageIcon, Loader2, Link } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { uploadService } from '@/services/uploadService';
import { resolveImageUrl } from '@/utils/imageUrl';

const MAX_SIZE_MB = 5;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
}

export function ImageUpload({ value, onChange }: ImageUploadProps) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return t('common.imageUpload.invalidType');
    }
    if (file.size > MAX_SIZE_BYTES) {
      return t('common.imageUpload.fileTooLarge', { maxSize: MAX_SIZE_MB });
    }
    return null;
  };

  const handleUpload = useCallback(
    async (file: File) => {
      const error = validateFile(file);
      if (error) {
        toast.error(error);
        return;
      }

      // Show local preview immediately
      const localPreview = URL.createObjectURL(file);
      setPreview(localPreview);
      setUploading(true);

      try {
        const url = await uploadService.uploadImage(file);
        onChange(url);
        setPreview(null);
        URL.revokeObjectURL(localPreview);
      } catch {
        toast.error(t('common.imageUpload.failedUpload'));
        setPreview(null);
        URL.revokeObjectURL(localPreview);
      } finally {
        setUploading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onChange]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleUpload(file);
    }
    // Reset input so the same file can be selected again
    e.target.value = '';
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) {
        void handleUpload(file);
      }
    },
    [handleUpload]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleRemove = () => {
    onChange('');
    setPreview(null);
  };

  const displayUrl = preview ?? resolveImageUrl(value);

  return (
    <div className="space-y-2">
      <label className="mb-1 block text-sm font-medium text-gray-700">
        {t('common.imageUpload.label')}
      </label>

      {displayUrl ? (
        <div className="relative group">
          <div className="aspect-video overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            <img src={displayUrl} alt="Menu item" className="h-full w-full object-cover" />
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
                <Loader2 className="h-8 w-8 animate-spin text-white" />
              </div>
            )}
          </div>
          {!uploading && (
            <div className="absolute top-2 right-2 flex gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-full bg-white/90 p-1.5 text-gray-600 shadow hover:bg-white"
                title={t('common.imageUpload.replaceImage')}
              >
                <Upload className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"
                title={t('common.imageUpload.removeImage')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 cursor-pointer transition-colors
            ${
              dragOver
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100'
            }
          `}
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
          ) : (
            <ImageIcon className="h-8 w-8 text-gray-400" />
          )}
          <div className="text-center">
            <p className="text-sm font-medium text-gray-700">
              {uploading ? t('common.imageUpload.uploading') : t('common.imageUpload.clickOrDrag')}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {t('common.imageUpload.fileTypes', { maxSize: MAX_SIZE_MB })}
            </p>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* URL input toggle */}
      {!value && !uploading && (
        <div>
          <button
            type="button"
            onClick={() => {
              setShowUrlInput(!showUrlInput);
            }}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
          >
            <Link className="h-3 w-3" />
            {t('common.imageUpload.pasteUrl')}
          </button>
          {showUrlInput && (
            <input
              type="url"
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
              }}
              placeholder="https://example.com/image.jpg"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          )}
        </div>
      )}
    </div>
  );
}
