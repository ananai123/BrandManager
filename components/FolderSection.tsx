import React, { useState, useRef, useEffect } from 'react';
import { Folder } from '../types';
import { FolderIcon } from './icons/FolderIcon';
import { PlusIcon } from './icons/PlusIcon';
import { EditIcon } from './icons/EditIcon';
import { TrashIcon } from './icons/TrashIcon';
import { GalleryIcon } from './icons/GalleryIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { DownloadIcon } from './icons/DownloadIcon';

interface FolderSectionProps {
  folders: Folder[];
  selectedFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onUpdateFolder: (id: string, newName: string) => void;
  onDeleteFolder: (id: string) => void;
  onImageDrop: (imageId: string, folderId: string | null) => void;
  onFolderMove: (folderId: string, targetParentId: string | null) => void;
  onDownloadFolder: (folderId: string | null) => void;
  isEditor: boolean;
}

interface FolderTreeItemProps {
  folder: Folder;
  allFolders: Folder[];
  selectedFolderId: string | null;
  level: number;
  onSelect: (id: string) => void;
  onUpdate: (id: string, newName: string) => void;
  onDelete: (id: string) => void;
  onImageDrop: (imageId: string, folderId: string) => void;
  onFolderMove: (folderId: string, targetParentId: string) => void;
  onDownload: (folderId: string) => void;
  isEditor: boolean;
}

const FolderTreeItem: React.FC<FolderTreeItemProps> = ({ 
  folder, 
  allFolders, 
  selectedFolderId, 
  level,
  onSelect, 
  onUpdate, 
  onDelete, 
  onImageDrop,
  onFolderMove,
  onDownload,
  isEditor
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [draftName, setDraftName] = useState(folder.name);
  const [isDragOver, setIsDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get children of this folder
  const children = allFolders.filter(f => f.parentId === folder.id);
  const hasChildren = children.length > 0;

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  // Auto-expand if a child is selected
  useEffect(() => {
    const isChildSelected = (parentId: string): boolean => {
        const directChildren = allFolders.filter(f => f.parentId === parentId);
        if (directChildren.some(c => c.id === selectedFolderId)) return true;
        return directChildren.some(c => isChildSelected(c.id));
    };
    
    if (isChildSelected(folder.id)) {
        setIsExpanded(true);
    }
  }, [selectedFolderId, folder.id, allFolders]);

  const handleSave = () => {
    if (draftName.trim()) {
      onUpdate(folder.id, draftName.trim());
    }
    setIsEditing(false);
  };
  
  const handleCancel = () => {
    setDraftName(folder.name);
    setIsEditing(false);
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (!isEditor) return;

    const imageId = e.dataTransfer.getData('imageId');
    const droppedFolderId = e.dataTransfer.getData('folderId');

    if (imageId) {
      onImageDrop(imageId, folder.id);
    } else if (droppedFolderId) {
       // Prevent dropping a folder into itself or its children
       if (droppedFolderId === folder.id) return;
       
       // Check for circular dependency
       let currentCheck = folder;
       let isCircular = false;
       while (currentCheck.parentId) {
           if (currentCheck.parentId === droppedFolderId) {
               isCircular = true;
               break;
           }
           const parent = allFolders.find(f => f.id === currentCheck.parentId);
           if (!parent) break;
           currentCheck = parent;
       }

       if (!isCircular) {
           onFolderMove(droppedFolderId, folder.id);
           setIsExpanded(true);
       }
    }
  };

  const handleDragStart = (e: React.DragEvent) => {
      if (!isEditor) return;
      e.dataTransfer.setData('folderId', folder.id);
      e.stopPropagation();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isEditor) return;
    setIsDragOver(true);
  };
  
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const toggleExpand = (e: React.MouseEvent) => {
      e.stopPropagation();
      setIsExpanded(!isExpanded);
  };

  const handleClick = (e: React.MouseEvent) => {
      onSelect(folder.id);
      if (hasChildren) {
          setIsExpanded(!isExpanded);
      }
  };

  return (
    <div>
        <div
        draggable={!isEditing && isEditor}
        onDragStart={handleDragStart}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        className={`group relative flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-200 mb-0.5
            ${selectedFolderId === folder.id ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-[#342a4d] hover:text-white'}
            ${isDragOver ? 'bg-indigo-900 ring-2 ring-indigo-500' : ''}
        `}
        style={{ marginLeft: `${level * 12}px` }}
        >
        <div 
            className={`p-0.5 rounded hover:bg-white/10 ${hasChildren ? 'opacity-100' : 'opacity-0'}`}
            onClick={toggleExpand}
        >
            {isExpanded ? <ChevronDownIcon className="h-3 w-3"/> : <ChevronRightIcon className="h-3 w-3"/>}
        </div>

        <FolderIcon className={`h-4 w-4 flex-shrink-0 ${selectedFolderId === folder.id ? 'text-white' : 'text-gray-500 group-hover:text-white'}`} />
        
        <div className="flex-grow min-w-0">
            {isEditing ? (
            <input
                ref={inputRef}
                type="text"
                value={draftName}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
                if (e.key === 'Escape') handleCancel();
                }}
                onBlur={handleSave}
                className="w-full bg-[#190f2e] text-white text-xs rounded px-1 border border-indigo-500 focus:outline-none"
            />
            ) : (
            <span className="text-sm font-medium truncate block select-none">
                {folder.name}
            </span>
            )}
        </div>

        {/* Download Button (Available for everyone) */}
        {!isEditing && (
            <button 
                onClick={(e) => { e.stopPropagation(); onDownload(folder.id); }} 
                className="p-1 hover:bg-[#342a4d] rounded text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                title="Download Pasta"
            >
                <DownloadIcon className="h-3.5 w-3.5" />
            </button>
        )}

        {isEditor && (
            <div className={`flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ${isEditing ? 'hidden' : ''}`}>
                <button onClick={(e) => { e.stopPropagation(); setIsEditing(true); }} className="p-1 hover:bg-[#342a4d] rounded text-gray-400 hover:text-white">
                    <EditIcon className="h-3 w-3" />
                </button>
                <button onClick={(e) => { e.stopPropagation(); onDelete(folder.id); }} className="p-1 hover:bg-red-900/50 rounded text-gray-400 hover:text-red-400">
                    <TrashIcon className="h-3 w-3" />
                </button>
            </div>
        )}
        </div>

        {isExpanded && children.map(child => (
            <FolderTreeItem
                key={child.id}
                folder={child}
                allFolders={allFolders}
                selectedFolderId={selectedFolderId}
                level={level + 1}
                onSelect={onSelect}
                onUpdate={onUpdate}
                onDelete={onDelete}
                onImageDrop={onImageDrop}
                onFolderMove={onFolderMove}
                onDownload={onDownload}
                isEditor={isEditor}
            />
        ))}
    </div>
  );
};


const FolderSection: React.FC<FolderSectionProps> = ({ 
    folders, 
    selectedFolderId, 
    onSelectFolder, 
    onCreateFolder, 
    onUpdateFolder, 
    onDeleteFolder, 
    onImageDrop,
    onFolderMove,
    onDownloadFolder,
    isEditor
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const addInputRef = useRef<HTMLInputElement>(null);
  const [isRootDragOver, setIsRootDragOver] = useState(false);

  useEffect(() => {
    if (isAdding) {
      addInputRef.current?.focus();
    }
  }, [isAdding]);

  const handleCreate = () => {
    if (newFolderName.trim()) {
      // If a folder is selected, create subfolder inside it, otherwise root
      onCreateFolder(newFolderName.trim(), selectedFolderId);
    }
    setNewFolderName('');
    setIsAdding(false);
  };

  const handleRootDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsRootDragOver(false);

    if (!isEditor) return;
    
    const imageId = e.dataTransfer.getData('imageId');
    const folderId = e.dataTransfer.getData('folderId');

    if (imageId) {
        onImageDrop(imageId, null); // Move to root
    } else if (folderId) {
        onFolderMove(folderId, null); // Move to root
    }
  };

  // Only show top level folders, recursion handles the rest
  const rootFolders = folders.filter(f => f.parentId === null);

  return (
    <div className="flex flex-col gap-1 py-4 flex-grow overflow-y-auto">
      <div className="flex items-center justify-between px-3 mb-2">
         <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pastas</h3>
         {isEditor && (
             <button
            onClick={() => setIsAdding(true)}
            title="Nova Pasta"
            className="text-gray-500 hover:text-indigo-400 transition-colors"
            >
            <PlusIcon className="h-4 w-4" />
            </button>
         )}
      </div>
      
      {/* Root "All Assets" */}
      <div
        onDrop={handleRootDrop}
        onDragOver={(e) => { e.preventDefault(); if(isEditor) setIsRootDragOver(true); }}
        onDragLeave={() => setIsRootDragOver(false)}
        onClick={() => onSelectFolder(null)}
        className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200 mb-2
        ${selectedFolderId === null ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-[#342a4d] hover:text-white'}
        ${isRootDragOver ? 'bg-indigo-900 ring-2 ring-indigo-500' : ''}
        `}
      >
        <GalleryIcon className={`h-4 w-4 flex-shrink-0 ${selectedFolderId === null ? 'text-white' : 'text-gray-500 group-hover:text-white'}`} />
        <span className="text-sm font-medium flex-grow">Todos os Ativos</span>
        
        {/* Root Download Button */}
         <button 
            onClick={(e) => { e.stopPropagation(); onDownloadFolder(null); }} 
            className="p-1 hover:bg-[#342a4d] rounded text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
            title="Download Todos os Ativos"
        >
            <DownloadIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Folder Tree */}
      <div className="flex flex-col">
        {rootFolders.map(folder => (
          <FolderTreeItem
            key={folder.id}
            folder={folder}
            allFolders={folders}
            selectedFolderId={selectedFolderId}
            level={0}
            onSelect={onSelectFolder}
            onUpdate={onUpdateFolder}
            onDelete={onDeleteFolder}
            onImageDrop={onImageDrop}
            onFolderMove={onFolderMove}
            onDownload={onDownloadFolder}
            isEditor={isEditor}
          />
        ))}
      </div>

      {/* Add Folder Input */}
      {isAdding && (
        <div className="px-3 py-1 animate-fadeIn">
          <input
            ref={addInputRef}
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate();
              if (e.key === 'Escape') setIsAdding(false);
            }}
            onBlur={handleCreate}
            placeholder={selectedFolderId ? "Nova Subpasta" : "Nova Pasta Raiz"}
            className="w-full bg-[#190f2e] text-white text-sm rounded px-3 py-2 border border-indigo-500 focus:outline-none"
          />
          <div className="text-[10px] text-gray-500 mt-1 pl-1">
             Criando em: {selectedFolderId ? folders.find(f => f.id === selectedFolderId)?.name : 'Raiz'}
          </div>
        </div>
      )}
    </div>
  );
};

export default FolderSection;