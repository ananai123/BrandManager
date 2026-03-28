import React, { useEffect, useState } from 'react';
import { type ImageAsset } from '../types';
import { CloseIcon } from './icons/CloseIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { TrashIcon } from './icons/TrashIcon';

interface ImageModalProps {
  image: ImageAsset;
  onClose: () => void;
  onDelete: (id: string) => void;
  isEditor?: boolean;
}

const ImageModal: React.FC<ImageModalProps> = ({ image, onClose, onDelete, isEditor = false }) => {
  // Determine if main preview is PDF
  const pngVariant = image.variants.find(v => v.name.toLowerCase().endsWith('.png'));
  const previewUrl = pngVariant ? pngVariant.url : image.url;
  const isPdfPreview = !pngVariant && (image.url.startsWith('data:application/pdf') || image.url.includes('application/pdf') || (image.variants.find(v => v.url === image.url)?.name.toLowerCase().endsWith('.pdf') ?? false));
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (isPdfPreview) {
      try {
        fetch(image.url)
            .then(res => res.blob())
            .then(blob => {
                const url = URL.createObjectURL(blob);
                setBlobUrl(url);
            })
            .catch(e => {
                console.error("Error converting PDF to blob", e);
                setBlobUrl(image.url);
            });
      } catch (e) {
        setBlobUrl(image.url);
      }
    }
    
    return () => {
        if (blobUrl && blobUrl.startsWith('blob:')) {
            URL.revokeObjectURL(blobUrl);
        }
    };
  }, [image.url, isPdfPreview]);

  const handleDelete = () => {
    onDelete(image.id);
  };
  
  const handleDownload = async (variant: { url: string, name: string }) => {
    try {
      const response = await fetch(variant.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = variant.name;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download failed:', error);
      // Fallback
      window.open(variant.url, '_blank');
    }
  };
  
  // Helper to extract clean extension/format name
  const getFormatName = (filename: string) => {
      const ext = filename.split('.').pop()?.toUpperCase();
      return ext || 'FILE';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="relative max-w-5xl max-h-[95vh] w-full bg-[#231a38] rounded-lg shadow-2xl flex flex-col overflow-hidden m-4 h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between p-4 border-b border-[#342a4d] flex-shrink-0 bg-[#231a38]">
          <div className="flex flex-col">
            <h2 className="text-lg font-semibold text-gray-100 truncate flex items-center gap-2" title={image.name}>
                {image.name}
            </h2>
            <div className="flex gap-1 mt-1">
                {image.variants.map((v, idx) => (
                    <span key={idx} className="text-[10px] bg-[#2d2442] text-gray-300 px-1.5 py-0.5 rounded border border-[#453a5f]">
                        {getFormatName(v.name)}
                    </span>
                ))}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-gray-400 rounded-full hover:bg-[#342a4d] hover:text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-gray-800"
          >
            <CloseIcon className="h-6 w-6" />
          </button>
        </header>

        <div className="flex-grow bg-[#190f2e] flex flex-col justify-center items-center overflow-hidden relative">
          {isPdfPreview ? (
            blobUrl ? (
                <embed 
                    src={blobUrl} 
                    type="application/pdf"
                    className="w-full h-full rounded-b-lg"
                />
            ) : (
                <div className="flex flex-col items-center justify-center text-gray-400">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white mb-4"></div>
                    <p>Carregando visualização do PDF...</p>
                </div>
            )
          ) : (
            <div className="overflow-y-auto w-full h-full flex items-center justify-center p-4">
                <img
                    src={previewUrl}
                    alt={image.name}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full h-auto w-auto object-contain shadow-lg"
                />
            </div>
          )}
        </div>

        <footer className="flex-shrink-0 flex justify-between items-center gap-3 p-4 border-t border-[#342a4d] bg-[#231a38]/90">
           <div className="flex flex-wrap gap-2">
               {/* Generate a Download Button for EACH variant */}
               {image.variants.map((variant) => (
                    <button
                        key={variant.id}
                        onClick={() => handleDownload(variant)}
                        className="inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-semibold text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-500 transition-all duration-200"
                    >
                        <DownloadIcon className="h-4 w-4" />
                        <span>{getFormatName(variant.name)}</span>
                    </button>
               ))}
           </div>
           
           {isEditor && (
            <button
                onClick={handleDelete}
                aria-label="Delete asset"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 border border-transparent rounded-lg shadow-sm hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 focus:ring-offset-gray-900 transition-all duration-200"
            >
                <TrashIcon className="h-5 w-5" />
                <span>Delete</span>
            </button>
           )}
        </footer>
      </div>
    </div>
  );
};

export default ImageModal;