import React from 'react';
import { type ImageAsset } from '../types';
import ImageCard from './ImageCard';
import { EmptyStateIcon } from './icons/EmptyStateIcon';
import { FilterIcon } from './icons/FilterIcon';

interface ImageGalleryProps {
  images: ImageAsset[];
  onDelete: (id: string) => void;
  onSelect: (image: ImageAsset) => void;
  isLoading: boolean;
  totalImageCount: number;
  isEditor: boolean;
}

const ImageGallery: React.FC<ImageGalleryProps> = ({ images, onDelete, onSelect, isLoading, totalImageCount, isEditor }) => {
  if (isLoading) {
    return (
        <div className="flex flex-col items-center justify-center h-64 py-20 animate-in fade-in duration-500">
            <div className="relative">
                <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                <div className="absolute inset-0 w-12 h-12 border-4 border-transparent border-b-indigo-400/30 rounded-full animate-spin-slow"></div>
            </div>
            <div className="mt-6 text-center">
                <p className="text-indigo-300 font-medium tracking-wide animate-pulse">Carregando ativos...</p>
                <p className="text-xs text-gray-500 mt-1">Isso pode levar alguns instantes</p>
            </div>
        </div>
    );
  }

  if (images.length === 0) {
    if (totalImageCount > 0) {
        return (
            <div className="mt-8 flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-700 p-12 text-center h-full">
              <FilterIcon className="mx-auto h-12 w-12 text-gray-500" />
              <h3 className="mt-4 text-xl font-semibold text-white">No assets match your filters</h3>
              <p className="mt-2 text-sm text-gray-400">Try adjusting or clearing your selected filters.</p>
            </div>
        );
    }
    return (
      <div className="mt-8 flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-700 p-12 text-center h-full">
        <EmptyStateIcon className="mx-auto h-12 w-12 text-gray-500" />
        <h3 className="mt-4 text-xl font-semibold text-white">No brand assets found</h3>
        <p className="mt-2 text-sm text-gray-400">Get started by uploading your first image.</p>
      </div>
    );
  }

  return (
    <div className="mt-8 columns-2 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 gap-4 sm:gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {images.map((image) => (
        <ImageCard key={image.id} image={image} onDelete={onDelete} onSelect={onSelect} isEditor={isEditor} />
      ))}
    </div>
  );
};

export default ImageGallery;