import React, { useState } from 'react';
import { type ImageAsset } from '../types';
import { TrashIcon } from './icons/TrashIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { PdfFileIcon } from './icons/PdfFileIcon';

interface ImageCardProps {
  image: ImageAsset;
  onDelete: (id: string) => void;
  onSelect: (image: ImageAsset) => void;
  isEditor: boolean;
}

const ImageCard: React.FC<ImageCardProps> = ({ image, onDelete, onSelect, isEditor }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const isPdf = image.url.startsWith('data:application/pdf') || image.url.includes('application/pdf') || (image.variants.find(v => v.url === image.url)?.name.toLowerCase().endsWith('.pdf') ?? false);

  const pngVariant = image.variants.find(v => v.name.toLowerCase().endsWith('.png'));
  const previewUrl = pngVariant ? pngVariant.url : (image.thumbnailUrl || image.url);

  const handleDeleteClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation(); // Prevent any parent click handlers
    onDelete(image.id);
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(image.url);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = image.name + (isPdf ? '.pdf' : '.png');
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Download failed:', error);
      // Fallback to opening in new tab if download fails
      window.open(image.url, '_blank');
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isEditor) {
        e.preventDefault();
        return;
    }
    e.dataTransfer.setData('imageId', image.id);
  };
  
  const getExtensions = () => {
      const exts = new Set(image.variants.map(v => v.name.split('.').pop()?.toUpperCase() || 'FILE'));
      return Array.from(exts).slice(0, 3); // Show max 3 extensions
  };
  
  const extensions = getExtensions();
  const extraCount = image.variants.length > 3 ? `+${image.variants.length - 3}` : '';

  return (
    <div 
      draggable={isEditor}
      onDragStart={handleDragStart}
      className={`group relative overflow-hidden rounded-lg bg-[#231a38] shadow-lg transition-all duration-300 ease-in-out hover:shadow-indigo-500/30 hover:scale-105 mb-4 sm:mb-6 break-inside-avoid cursor-pointer`}
      onClick={() => onSelect(image)}
    >
      {isPdf ? (
        <div className="w-full h-48 bg-[#2d2442] flex flex-col items-center justify-center p-4">
             <PdfFileIcon className="h-16 w-16 text-red-500 mb-2" />
             <span className="text-xs text-gray-400 font-mono">PDF DOCUMENT</span>
        </div>
      ) : (
        <div className="relative w-full overflow-hidden bg-[#2d2442]">
            {!isLoaded && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#2d2442] animate-pulse">
                    <div className="w-8 h-8 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                </div>
            )}
            <img
                src={previewUrl}
                alt={image.name}
                onLoad={() => setIsLoaded(true)}
                referrerPolicy="no-referrer"
                className={`h-auto w-full transition-all duration-500 ${isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-95'} group-hover:scale-110`}
            />
        </div>
      )}
      
      
      <div className={`absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent ${isPdf ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity duration-300 pointer-events-none`} />
      
      <div className={`absolute bottom-0 left-0 p-3 w-full opacity-100 transition-opacity duration-300`}>
        <div className="flex gap-1">
            {extensions.map(ext => (
                <span key={ext} className="text-[10px] bg-[#190f2e]/90 text-gray-300 px-1.5 py-0.5 rounded border border-[#453a5f]">
                    {ext}
                </span>
            ))}
            {extraCount && <span className="text-[10px] text-gray-400 pl-1">{extraCount}</span>}
        </div>
      </div>
      
      {/* Quick download main file */}
      <button
        onClick={handleDownload}
        aria-label="Download preview"
        className="absolute top-2 left-2 z-10 p-1.5 bg-blue-600/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100 hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 focus:ring-offset-gray-800"
      >
        <DownloadIcon className="h-4 w-4" />
      </button>

      {isEditor && (
        <button
            onClick={handleDeleteClick}
            aria-label="Delete asset"
            className="absolute top-2 right-2 z-10 p-1.5 bg-red-600/80 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 transform scale-75 group-hover:scale-100 hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 focus:ring-offset-gray-800"
        >
            <TrashIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

export default ImageCard;