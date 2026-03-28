import React, { useState, useRef, useEffect } from 'react';
import { GalleryIcon } from './icons/GalleryIcon';
import { EditIcon } from './icons/EditIcon';
import { SaveIcon } from './icons/SaveIcon';
import { UploadIcon } from './icons/UploadIcon';

interface HeaderProps {
  title: string;
  logoUrl: string | null;
  onTitleChange: (newTitle: string) => void;
  onLogoChange: (newLogo: string | null) => void;
  isEditor: boolean;
  dbStatus: { success: boolean; message: string } | null;
}

const Header: React.FC<HeaderProps> = ({ 
  title, 
  logoUrl, 
  onTitleChange, 
  onLogoChange, 
  isEditor,
  dbStatus,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftTitle(title);
    }
  }, [title, isEditing]);

  const handleEditToggle = () => {
    setIsEditing(true);
  };

  const handleSave = () => {
    onTitleChange(draftTitle.trim() || 'Banco de Imagens MED-Review');
    setIsEditing(false);
  };

  const handleLogoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result;
        if (typeof result === 'string') {
          onLogoChange(result);
        }
      };
      reader.onerror = () => {
        console.error("Failed to read the logo file.");
        onLogoChange(null);
      };
      reader.readAsDataURL(file);
    }
    event.target.value = ''; // Reset input
  };

  return (
    <div className="flex flex-col gap-6 pb-6 border-b border-[#342a4d]">
      {/* Brand Identity */}
      <div className="flex flex-col gap-4">
        {/* Logo Container - Adjusted for variable width logos */}
        <div className="relative group h-16 w-fit">
          <div
            className={`h-full min-w-[4rem] rounded-xl overflow-hidden bg-[#2d2442] flex items-center justify-center border-2 border-[#342a4d] ${isEditor ? 'cursor-pointer hover:border-indigo-500' : ''}`}
            onClick={isEditor ? () => logoInputRef.current?.click() : undefined}
            title={isEditor ? 'Alterar logo' : undefined}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={title} className="h-full w-auto object-contain p-1" />
            ) : (
              <GalleryIcon className="h-8 w-8 text-indigo-400" />
            )}
            {isEditor && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <UploadIcon className="h-6 w-6 text-white" />
              </div>
            )}
          </div>
          <input type="file" ref={logoInputRef} onChange={handleLogoFileChange} className="hidden" accept="image/*" />
        </div>

        <div className="flex items-start justify-between gap-2">
            {isEditing ? (
            <div className="flex-grow">
                <textarea
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full bg-[#190f2e] text-white rounded p-2 text-lg font-bold resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 border border-[#342a4d]"
                rows={2}
                />
                <div className="flex gap-2 mt-2">
                    <button onClick={handleSave} className="p-1 text-green-400 hover:bg-[#342a4d] rounded"><SaveIcon className="h-5 w-5"/></button>
                </div>
            </div>
            ) : (
            <div className="flex flex-col gap-1">
                <h1 className="text-xl font-bold text-gray-100 leading-tight break-words">
                    {title}
                </h1>
                {dbStatus && (
                    <div className="flex items-center gap-1.5">
                        <div className={`w-1.5 h-1.5 rounded-full ${dbStatus.success ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]'}`}></div>
                        <span className={`text-[10px] font-medium uppercase tracking-wider ${dbStatus.success ? 'text-green-500/80' : 'text-red-500/80'}`}>
                            {dbStatus.success ? 'Sistema Online' : 'Erro de Conexão'}
                        </span>
                    </div>
                )}
            </div>
            )}
            
            {isEditor && !isEditing && (
                <button onClick={handleEditToggle} className="text-gray-500 hover:text-white mt-1">
                    <EditIcon className="h-4 w-4" />
                </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default Header;