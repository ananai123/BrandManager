import React, { useRef } from 'react';
import { UploadIcon } from './icons/UploadIcon';
import { FolderUploadIcon } from './icons/FolderUploadIcon';

interface UploadButtonProps {
  onUpload: (files: FileList) => void;
  onFolderUpload: (files: FileList) => void;
}

const UploadButton: React.FC<UploadButtonProps> = ({ onUpload, onFolderUpload }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFolderClick = () => {
    folderInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onUpload(event.target.files);
      event.target.value = '';
    }
  };

  const handleFolderChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onFolderUpload(event.target.files);
      event.target.value = '';
    }
  };

  return (
    <div className="flex flex-row gap-2">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*,application/pdf"
        multiple
      />
      <input
        type="file"
        ref={folderInputRef}
        onChange={handleFolderChange}
        className="hidden"
        // @ts-ignore - webkitdirectory is a non-standard attribute but widely supported
        webkitdirectory=""
        directory=""
        multiple
      />
      
      <button
        onClick={handleFileClick}
        title="Upload Assets"
        className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-gray-900 transition-all duration-200 whitespace-nowrap"
      >
        <UploadIcon className="h-5 w-5" />
        <span className="">Upload Arquivos</span>
      </button>

      <button
        onClick={handleFolderClick}
        title="Upload Folder"
        className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 border border-transparent rounded-lg shadow-sm hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-gray-900 transition-all duration-200 whitespace-nowrap"
      >
        <FolderUploadIcon className="h-5 w-5" />
        <span className="">Upload Pasta</span>
      </button>
    </div>
  );
};

export default UploadButton;