import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { type ImageAsset, type Folder, type AssetVariant } from './types';
import Header from './components/Header';
import ImageGallery from './components/ImageGallery';
import ImageModal from './components/ImageModal';
import SearchBar from './components/SearchBar';
import UploadButton from './components/UploadButton';
import FolderSection from './components/FolderSection'; // Restored import
import ConfirmModal from './components/ConfirmModal';
import { v4 as uuidv4 } from 'uuid';
import JSZip from 'jszip';
import { UploadIcon } from './components/icons/UploadIcon';
import { db } from './utils/db';
import { supabase } from './utils/supabase';
import { FolderIcon } from './components/icons/FolderIcon';
import { ChevronRightIcon } from './components/icons/ChevronRightIcon';
import { PlusIcon } from './components/icons/PlusIcon';
import { EditIcon } from './components/icons/EditIcon';
import { TrashIcon } from './components/icons/TrashIcon';
import { SaveIcon } from './components/icons/SaveIcon';
import { GalleryIcon } from './components/icons/GalleryIcon';
import { SettingsIcon } from './components/icons/SettingsIcon';
import { LockIcon } from './components/icons/LockIcon';
import { UnlockIcon } from './components/icons/UnlockIcon';
import { DownloadIcon } from './components/icons/DownloadIcon';

const App: React.FC = () => {
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [totalImages, setTotalImages] = useState(0);
  const PAGE_SIZE = 24;
  const observerTarget = useRef<HTMLDivElement>(null);
  const [selectedImage, setSelectedImage] = useState<ImageAsset | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [galleryTitle, setGalleryTitle] = useState('Banco de Imagens MED-Review');
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isEditor, setIsEditor] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  
  // Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);
  
  // Folder editing states
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isRenamingFolder, setIsRenamingFolder] = useState(false);
  const [renameFolderName, setRenameFolderName] = useState('');
  const newFolderInputRef = useRef<HTMLInputElement>(null);
  const renameFolderInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    const checkUser = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        setUser(session?.user || null);
        setIsEditor(!!session?.user);
    };

    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user || null);
        setIsEditor(!!session?.user);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const initData = async () => {
        try {
            // Migration code kept for safety
            const lsImages = localStorage.getItem('brand-assets');
            if (lsImages) {
                try {
                    const parsedImages = JSON.parse(lsImages).map((img: any) => ({
                        ...img,
                        folderId: img.folderId !== undefined ? img.folderId : null,
                        variants: img.variants || [{ id: uuidv4(), type: 'unknown', url: img.url, name: img.name }],
                        createdAt: img.createdAt || Date.now()
                    }));
                    if (parsedImages.length > 0) await db.addImages(parsedImages);
                    localStorage.removeItem('brand-assets');
                } catch (e) { console.error("Migration error", e); }
            }
            const lsFolders = localStorage.getItem('brand-folders');
            if (lsFolders) {
                try {
                    const parsedFolders = JSON.parse(lsFolders);
                    if (parsedFolders.length > 0) await db.addFolders(parsedFolders);
                    localStorage.removeItem('brand-folders');
                } catch (e) { console.error("Migration error", e); }
            }
            const lsTitle = localStorage.getItem('brand-gallery-title');
            if (lsTitle) {
                await db.saveSetting('brand-gallery-title', JSON.parse(lsTitle));
                localStorage.removeItem('brand-gallery-title');
            }
             const lsLogo = localStorage.getItem('brand-gallery-logo');
            if (lsLogo) {
                await db.saveSetting('brand-gallery-logo', JSON.parse(lsLogo));
                localStorage.removeItem('brand-gallery-logo');
            }

            // Load from DB
            const dbFolders = await db.getAllFolders();
            const dbTitle = await db.getSetting('brand-gallery-title');
            const dbLogo = await db.getSetting('brand-gallery-logo');

            const formattedFolders = dbFolders.map(f => ({
                ...f,
                parentId: f.parentId || null
            }));

            setFolders(formattedFolders);
            if (dbTitle) setGalleryTitle(dbTitle);
            if (dbLogo) setCustomLogo(dbLogo);

        } catch (error) {
            console.error("Failed to initialize data from DB", error);
        } finally {
            setIsLoading(false);
        }
    };

    initData();
  }, []);

  // Reset images when filters change
  useEffect(() => {
    const refreshImages = async () => {
        setIsLoading(true);
        setPage(0);
        setHasMore(true);
        
        // Logic to get all subfolder IDs recursively
        let folderIds: string[] | null = null;
        if (selectedFolderId) {
            const childrenMap = new Map<string | null, any[]>();
            folders.forEach(f => {
                const list = childrenMap.get(f.parentId) || [];
                list.push(f);
                childrenMap.set(f.parentId, list);
            });

            const getDescendants = (id: string): string[] => {
                const result = [id];
                const children = childrenMap.get(id) || [];
                children.forEach(child => {
                    result.push(...getDescendants(child.id));
                });
                return result;
            };
            folderIds = getDescendants(selectedFolderId);
        }

        const { images: dbImages, totalCount } = await db.getImages({ 
            folderIds: folderIds,
            searchQuery: searchQuery,
            limit: PAGE_SIZE,
            offset: 0
        });
        setImages(dbImages);
        setTotalImages(totalCount);
        setHasMore(dbImages.length < totalCount);
        setIsLoading(false);
    };
    refreshImages();
  }, [selectedFolderId, searchQuery, folders]);

  const loadMoreImages = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    const nextPage = page + 1;
    
    let folderIds: string[] | null = null;
    if (selectedFolderId) {
        const childrenMap = new Map<string | null, any[]>();
        folders.forEach(f => {
            const list = childrenMap.get(f.parentId) || [];
            list.push(f);
            childrenMap.set(f.parentId, list);
        });

        const getDescendants = (id: string): string[] => {
            const result = [id];
            const children = childrenMap.get(id) || [];
            children.forEach(child => {
                result.push(...getDescendants(child.id));
            });
            return result;
        };
        folderIds = getDescendants(selectedFolderId);
    }

    const { images: dbImages, totalCount } = await db.getImages({
        folderIds: folderIds,
        searchQuery: searchQuery,
        limit: PAGE_SIZE,
        offset: nextPage * PAGE_SIZE
    });

    if (dbImages.length > 0) {
        setImages(prev => {
            const newImages = dbImages.filter(img => !prev.find(p => p.id === img.id));
            return [...prev, ...newImages];
        });
        setPage(nextPage);
        setHasMore((nextPage * PAGE_SIZE) + dbImages.length < totalCount);
    } else {
        setHasMore(false);
    }
    setIsLoadingMore(false);
  }, [page, hasMore, isLoadingMore, selectedFolderId, searchQuery, folders]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isLoadingMore) {
          loadMoreImages();
        }
      },
      { threshold: 1.0 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [loadMoreImages, hasMore, isLoading, isLoadingMore]);

  const handleToggleEditor = () => {
      if (!user) {
          setShowLoginModal(true);
          setShowAdminMenu(false);
      } else {
          // If already logged in, we can just toggle the local state if we want a "view only" mode while logged in
          // but usually being logged in means you are an editor in this app's context.
          // For simplicity, let's just show a logout option in the menu instead of a toggle.
      }
  };

  const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsAuthLoading(true);
      setAuthError(null);
      try {
          const { error } = await supabase.auth.signInWithPassword({
              email: loginEmail,
              password: loginPassword,
          });
          if (error) throw error;
          setShowLoginModal(false);
          setLoginEmail('');
          setLoginPassword('');
      } catch (err: any) {
          setAuthError(err.message || 'Erro ao fazer login');
      } finally {
          setIsAuthLoading(false);
      }
  };

  const handleLogout = async () => {
      await supabase.auth.signOut();
      setShowAdminMenu(false);
  };

  const handleTitleChange = async (newTitle: string) => {
      setGalleryTitle(newTitle);
      await db.saveSetting('brand-gallery-title', newTitle);
  };

  const handleLogoChange = async (newLogo: string | null) => {
      setCustomLogo(newLogo);
      await db.saveSetting('brand-gallery-logo', newLogo);
  };

  const isPreviewableImage = (name: string, type: string) => {
      return type.startsWith('image/') && !type.includes('tiff') && !type.includes('psd') && !type.includes('ai');
  };

  const generateThumbnail = (dataUrl: string): Promise<string> => {
    return new Promise((resolve) => {
        if (dataUrl.startsWith('data:application/pdf')) {
            resolve(dataUrl); // Can't easily thumbnail PDF on client without library
            return;
        }
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 400;
            const scale = MAX_WIDTH / img.width;
            if (scale >= 1) {
                resolve(dataUrl);
                return;
            }
            canvas.width = MAX_WIDTH;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });
  };

  const processFilesWithPaths = useCallback((items: { file: File, path: string }[]) => {
    const knownFolders = new Map<string, Folder>();
    folders.forEach(f => {
        const key = `${f.parentId}/${f.name}`;
        knownFolders.set(key, f);
    });

    const newFoldersList: Folder[] = [];
    
    const getOrCreateFolder = (pathParts: string[]): string | null => {
        let currentParentId: string | null = selectedFolderId; 
        for (const partName of pathParts) {
            const key = `${currentParentId}/${partName}`;
            if (knownFolders.has(key)) {
                currentParentId = knownFolders.get(key)!.id;
            } else {
                const newId = uuidv4();
                const newFolder: Folder = { id: newId, name: partName, parentId: currentParentId };
                newFoldersList.push(newFolder);
                knownFolders.set(key, newFolder);
                currentParentId = newId;
            }
        }
        return currentParentId;
    };

    const promises = items.map(({ file, path }) => {
        return new Promise<{ asset: ImageAsset | null, variant: AssetVariant, folderId: string | null, isNewAsset: boolean }>(async (resolve) => {
            if (file.name.startsWith('.') || path.includes('/.')) {
                resolve({ asset: null, variant: {} as any, folderId: null, isNewAsset: false });
                return;
            }
            const extension = file.name.split('.').pop()?.toLowerCase();
            const type = file.type || `application/${extension}`;
            
            try {
                const parts = path.split('/');
                let folderId: string | null = selectedFolderId;
                if (parts.length > 1) {
                    parts.pop(); 
                    folderId = getOrCreateFolder(parts);
                }

                const assetId = uuidv4();
                const sanitizedFileName = file.name
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .replace(/[^a-zA-Z0-9._-]/g, '_');
                const storagePath = `${assetId}/${sanitizedFileName}`;
                
                // Upload to Supabase Storage
                const publicUrl = await db.uploadFile(file, storagePath);
                
                // Generate thumbnail locally
                const readAsDataURL = (f: File): Promise<string> => {
                    return new Promise((res) => {
                        const r = new FileReader();
                        r.onload = (e) => res(e.target?.result as string);
                        r.readAsDataURL(f);
                    });
                };
                
                const dataUrl = await readAsDataURL(file);
                const thumbnail = await generateThumbnail(dataUrl);

                const lastDotIndex = file.name.lastIndexOf('.');
                const baseName = lastDotIndex !== -1 ? file.name.substring(0, lastDotIndex) : file.name;
                const variant: AssetVariant = { id: uuidv4(), type: type, url: publicUrl, name: file.name };

                resolve({
                    asset: { id: assetId, name: baseName, url: publicUrl, thumbnailUrl: thumbnail, folderId: folderId, variants: [variant], createdAt: Date.now() },
                    variant, folderId, isNewAsset: true
                });
            } catch (error) {
                console.error("Upload failed for file:", file.name, error);
                resolve({ asset: null, variant: {} as any, folderId: null, isNewAsset: false });
            }
        });
    });

    setNotification({ message: "Iniciando upload...", type: 'success' });
    Promise.all(promises).then(async (results) => {
        if (newFoldersList.length > 0) {
            await db.addFolders(newFoldersList);
            setFolders(prev => [...prev, ...newFoldersList]);
        }
        const validResults = results.filter(r => r.asset !== null);
        const updatedImagesMap = new Map<string, ImageAsset>();
        images.forEach(img => updatedImagesMap.set(img.id, img));
        const findExistingAssetId = (folderId: string | null, baseName: string) => {
            for (const [id, img] of updatedImagesMap.entries()) {
                if (img.folderId === folderId && img.name === baseName) return id;
            }
            return null;
        };
        for (const res of validResults) {
            if (!res.asset) continue;
            const existingId = findExistingAssetId(res.folderId, res.asset.name);
            if (existingId) {
                const existingAsset = updatedImagesMap.get(existingId)!;
                const newVariants = [...existingAsset.variants, res.variant];
                const currentIsImage = isPreviewableImage(existingAsset.name, existingAsset.variants.find(v => v.url === existingAsset.url)?.type || '');
                const newIsImage = isPreviewableImage(res.asset.name, res.variant.type);
                let newPreviewUrl = existingAsset.url;
                if (!currentIsImage && newIsImage) newPreviewUrl = res.variant.url;
                updatedImagesMap.set(existingId, { ...existingAsset, url: newPreviewUrl, variants: newVariants, createdAt: Date.now() });
            } else {
                updatedImagesMap.set(res.asset.id, res.asset);
            }
        }
        const finalImages = Array.from(updatedImagesMap.values());
        const touchedImages = finalImages.filter(img => validResults.some(r => r.folderId === img.folderId && r.asset?.name === img.name));
        if (touchedImages.length > 0) {
            await db.addImages(touchedImages); 
            setImages(finalImages);
            setNotification({ message: "Upload concluído com sucesso!", type: 'success' });
        } else if (validResults.length === 0) {
            setNotification({ message: "Nenhum arquivo válido encontrado para upload.", type: 'error' });
        }
    });
  }, [folders, selectedFolderId, images]);

  const handleImageUpload = useCallback((files: FileList) => {
    if (!isEditor) return;
    const items = Array.from(files).map(file => ({ file, path: file.name }));
    processFilesWithPaths(items);
  }, [processFilesWithPaths, isEditor]);

  const handleFolderUpload = useCallback((files: FileList) => {
    if (!isEditor) return;
    const items = Array.from(files).map(file => ({ file, path: file.webkitRelativePath || file.name }));
    processFilesWithPaths(items);
  }, [processFilesWithPaths, isEditor]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!isEditor) return; // Disable drag if not editor
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const scanFiles = async (entry: any, path: string = ''): Promise<{ file: File; path: string }[]> => {
    if (entry.isFile) {
        return new Promise((resolve) => {
            entry.file((file: File) => resolve([{ file, path: path + file.name }]));
        });
    } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const entries = await new Promise<any[]>((resolve) => reader.readEntries((results: any[]) => resolve(results)));
        const promises = entries.map((e) => scanFiles(e, path + entry.name + '/'));
        const results = await Promise.all(promises);
        return results.flat();
    }
    return [];
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsDragging(false);
    if (!isEditor) return; // Disable drop if not editor

    const items = e.dataTransfer.items;
    const promises: Promise<{ file: File; path: string }[]>[] = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i].webkitGetAsEntry();
        if (item) promises.push(scanFiles(item));
    }
    const results = await Promise.all(promises);
    const flatFiles = results.flat();
    if (flatFiles.length > 0) processFilesWithPaths(flatFiles);
  };

  const handleImageDelete = useCallback(async (id: string) => {
    if (!isEditor) {
        setNotification({ message: "Você precisa estar logado como editor para excluir arquivos.", type: 'error' });
        return;
    }

    setConfirmModal({
        isOpen: true,
        title: 'Excluir Arquivo',
        message: 'Tem certeza que deseja excluir este arquivo permanentemente? Esta ação não pode ser desfeita.',
        onConfirm: async () => {
            try {
                await db.deleteImage(id);
                setImages(prevImages => prevImages.filter(image => image.id !== id));
                setNotification({ message: "Arquivo excluído com sucesso.", type: 'success' });
                if (selectedImage?.id === id) setSelectedImage(null);
            } catch (error: any) {
                console.error("Failed to delete image:", error);
                setNotification({ message: `Erro ao excluir arquivo: ${error.message || 'Erro desconhecido'}`, type: 'error' });
            } finally {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        }
    });
  }, [isEditor, selectedImage]);

  const handleImageSelect = useCallback((image: ImageAsset) => setSelectedImage(image), []);
  const handleCloseModal = useCallback(() => setSelectedImage(null), []);

  const handleCreateFolder = async (name: string, parentId: string | null) => {
    if (!isEditor) return;
    if (name.trim()) {
        const newFolder: Folder = { id: uuidv4(), name: name.trim(), parentId: parentId };
        await db.addFolder(newFolder);
        setFolders(prev => [...prev, newFolder]);
    }
  };

  const handleRenameFolder = async () => {
      if (!isEditor) return;
      if (selectedFolderId && renameFolderName.trim()) {
          const folder = folders.find(f => f.id === selectedFolderId);
          if (folder) {
              const updated = { ...folder, name: renameFolderName.trim() };
              await db.updateFolder(updated);
              setFolders(prev => prev.map(f => f.id === selectedFolderId ? updated : f));
          }
      }
      setIsRenamingFolder(false);
  };
  
  const handleUpdateFolder = async (id: string, newName: string) => {
      if (!isEditor) return;
      const folder = folders.find(f => f.id === id);
      if (folder) {
          const updated = { ...folder, name: newName };
          await db.updateFolder(updated);
          setFolders(prev => prev.map(f => f.id === id ? updated : f));
      }
  };

  const handleDeleteFolder = async (id: string) => {
    if (!isEditor) return;
    
    setConfirmModal({
        isOpen: true,
        title: 'Excluir Pasta',
        message: 'Tem certeza? Isso apagará a pasta, subpastas e todos os ativos contidos nelas permanentemente.',
        onConfirm: async () => {
            try {
                const getDescendantIds = (rootId: string): string[] => {
                    const children = folders.filter(f => f.parentId === rootId);
                    let ids = children.map(c => c.id);
                    children.forEach(c => ids = [...ids, ...getDescendantIds(c.id)]);
                    return ids;
                };
                
                const foldersToDeleteIds = [id, ...getDescendantIds(id)];
                
                // Update DB
                for (const folderId of foldersToDeleteIds) await db.deleteFolder(folderId);
                
                // Update State
                setFolders(prev => prev.filter(f => !foldersToDeleteIds.includes(f.id)));
                
                const imagesToDelete = images.filter(img => img.folderId && foldersToDeleteIds.includes(img.folderId));
                if (imagesToDelete.length > 0) {
                    for (const img of imagesToDelete) await db.deleteImage(img.id);
                    setImages(prev => prev.filter(img => !img.folderId || !foldersToDeleteIds.includes(img.folderId)));
                }

                // Fix Navigation if we are inside a deleted folder or one of its descendants
                if (selectedFolderId && foldersToDeleteIds.includes(selectedFolderId)) {
                    const deletedFolderRoot = folders.find(f => f.id === id);
                    setSelectedFolderId(deletedFolderRoot?.parentId || null);
                }
                
                setNotification({ message: "Pasta excluída com sucesso.", type: 'success' });
            } catch (error: any) {
                console.error("Failed to delete folder:", error);
                setNotification({ message: `Erro ao excluir pasta: ${error.message || 'Erro desconhecido'}`, type: 'error' });
            } finally {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
            }
        }
    });
  };

  const handleMoveImageToFolder = async (imageId: string, folderId: string | null) => {
    if (!isEditor) return;
    const img = images.find(i => i.id === imageId);
    if (img) {
        const updatedImg = { ...img, folderId };
        await db.updateImage(updatedImg);
        setImages(prevImages => prevImages.map(image => image.id === imageId ? updatedImg : image));
    }
  };

  const handleFolderMove = async (folderId: string, targetParentId: string | null) => {
    if (!isEditor) return;
    const folder = folders.find(f => f.id === folderId);
    if (folder) {
        const updated = { ...folder, parentId: targetParentId };
        await db.updateFolder(updated);
        setFolders(prev => prev.map(f => f.id === folderId ? updated : f));
    }
  };




  // Helper for downloading images from a specific folder (recursive)
  const downloadImages = useCallback(async (imagesToDownload: ImageAsset[], rootFolderName: string) => {
      setIsDownloading(true);
      try {
          const zip = new JSZip();
          const nameCount: Record<string, number> = {};
          
          imagesToDownload.forEach(image => {
              image.variants.forEach(variant => {
                  let fileName = variant.name;
                  if (nameCount[fileName]) {
                      const lastDot = fileName.lastIndexOf('.');
                      const name = lastDot !== -1 ? fileName.substring(0, lastDot) : fileName;
                      const ext = lastDot !== -1 ? fileName.substring(lastDot) : '';
                      fileName = `${name} (${nameCount[variant.name]})${ext}`;
                      nameCount[variant.name]++;
                  } else {
                      nameCount[variant.name] = 1;
                  }
                  const parts = variant.url.split(',');
                  if (parts.length === 2) zip.file(fileName, parts[1], { base64: true });
              });
          });
          const content = await zip.generateAsync({ type: 'blob' });
          const url = window.URL.createObjectURL(content);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${rootFolderName}.zip`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
      } catch (error) {
          console.error("Failed to create zip file", error);
          setNotification({ message: "Ocorreu um erro ao gerar o arquivo zip.", type: 'error' });
      } finally {
          setIsDownloading(false);
      }
  }, []);

  // Download logic for "Download All" (Admin/Global)
  const handleDownloadAll = useCallback(async () => {
    if (images.length === 0) {
      setNotification({ message: "Não há imagens para baixar.", type: 'error' });
      return;
    }
    // Download ALL images in the system
    downloadImages(images, 'brand-assets-complete-backup');
  }, [images, downloadImages]);
  
  // Download logic for any specific folder (used in sidebar)
  const handleDownloadFolder = useCallback(async (folderId: string | null) => {
     // Find folder name
     const folderName = folderId ? folders.find(f => f.id === folderId)?.name || 'folder' : 'Todos os Ativos';
     
     // Find relevant images (recursive)
     const getDescendantIds = (rootId: string | null): Set<string | null> => {
        const ids = new Set<string | null>();
        ids.add(rootId);
        const children = folders.filter(f => f.parentId === rootId);
        children.forEach(child => {
            const descendantIds = getDescendantIds(child.id);
            descendantIds.forEach(id => ids.add(id));
        });
        return ids;
    };
    const relevantIds = getDescendantIds(folderId);
    const imagesToDownload = images.filter(image => relevantIds.has(image.folderId));

     if (imagesToDownload.length === 0) {
      setNotification({ message: "Esta pasta está vazia.", type: 'error' });
         return;
     }
     downloadImages(imagesToDownload, folderName);
  }, [folders, images, downloadImages]);


  useEffect(() => {
      if (isCreatingFolder) newFolderInputRef.current?.focus();
  }, [isCreatingFolder]);

  useEffect(() => {
    if (isRenamingFolder) renameFolderInputRef.current?.focus();
  }, [isRenamingFolder]);

  // Breadcrumb Logic
  const folderPath = useMemo(() => {
    if (!selectedFolderId) return [];
    const path: Folder[] = [];
    let current = folders.find(f => f.id === selectedFolderId);
    while (current) {
        path.unshift(current);
        if (current.parentId) {
            current = folders.find(f => f.id === current.parentId);
        } else {
            current = undefined;
        }
    }
    return path;
  }, [selectedFolderId, folders]);


  return (
    <div 
      className="flex h-screen overflow-hidden bg-[#190f2e] text-white relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => setShowAdminMenu(false)}
    >
      {isDragging && isEditor && (
        <div className="fixed inset-0 z-50 bg-[#2d2442]/90 backdrop-blur-sm flex items-center justify-center pointer-events-none border-4 border-indigo-500 border-dashed m-4 rounded-xl">
          <div className="text-center animate-bounce">
            <UploadIcon className="h-20 w-20 mx-auto text-white mb-4" />
            <h2 className="text-3xl font-bold text-white">Solte para fazer upload</h2>
          </div>
        </div>
      )}

      {/* Sidebar - Fixed Width - Restored Layout */}
      <aside className="w-72 bg-[#231a38] border-r border-[#342a4d] flex flex-col flex-shrink-0 z-20 hidden md:flex">
        <div className="flex flex-col h-full overflow-hidden">
           
           <div className="p-4 flex-shrink-0">
                {/* Header */}
                <div className="mb-4">
                        <Header 
                                title={galleryTitle}
                                logoUrl={customLogo}
                                onTitleChange={handleTitleChange}
                                onLogoChange={handleLogoChange}
                                isEditor={isEditor}
                            />
                </div>
                    
                {/* Search */}
                <div className="mb-2">
                    <SearchBar searchQuery={searchQuery} onSearch={setSearchQuery} />
                </div>
           </div>

            {/* Folder Tree restored */}
            <div className="flex-grow overflow-hidden flex flex-col px-4">
                <FolderSection
                    folders={folders}
                    selectedFolderId={selectedFolderId}
                    onSelectFolder={setSelectedFolderId}
                    onCreateFolder={handleCreateFolder}
                    onUpdateFolder={handleUpdateFolder}
                    onDeleteFolder={handleDeleteFolder}
                    onImageDrop={handleMoveImageToFolder}
                    onFolderMove={handleFolderMove}
                    onDownloadFolder={handleDownloadFolder}
                    isEditor={isEditor}
                />
            </div>
            
            {/* Discreet Sidebar Footer */}
            <div className="flex-shrink-0 p-4 border-t border-[#342a4d] bg-[#231a38] relative">
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowAdminMenu(!showAdminMenu);
                    }}
                    className="p-2 text-gray-400 hover:text-white hover:bg-[#342a4d] rounded-full transition-all"
                    title="Configurações"
                >
                    <SettingsIcon className="w-5 h-5 opacity-50 hover:opacity-100" />
                </button>
                
                {/* Popup Menu */}
                {showAdminMenu && (
                    <div 
                        className="absolute bottom-full left-4 mb-2 w-56 bg-[#2d2442] border border-[#453a5f] rounded-lg shadow-xl p-2 z-50 flex flex-col gap-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-3 py-2 rounded hover:bg-[#342a4d] cursor-pointer" onClick={handleToggleEditor}>
                             <span className="text-sm font-medium text-gray-200">{user ? 'Modo Edição Ativo' : 'Entrar como Editor'}</span>
                             {isEditor ? <UnlockIcon className="w-4 h-4 text-indigo-400" /> : <LockIcon className="w-4 h-4 text-gray-400" />}
                        </div>
                        
                        {user && (
                            <button 
                                onClick={handleLogout}
                                className="flex items-center gap-2 px-3 py-2 text-sm text-left text-red-400 hover:bg-red-900/20 rounded w-full"
                            >
                                <LockIcon className="w-4 h-4" />
                                <span>Sair</span>
                            </button>
                        )}
                        
                        <div className="h-px bg-[#453a5f] my-1"></div>
                        
                        <button 
                            onClick={handleDownloadAll}
                            disabled={isDownloading}
                            className="flex items-center gap-2 px-3 py-2 text-sm text-left text-gray-200 hover:bg-[#342a4d] rounded w-full disabled:opacity-50"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            <span>Baixar Backup Completo</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#190f2e]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
            <div className="max-w-7xl mx-auto">
                
                {/* Large Breadcrumb Navigation (The "Bigger Breadcrumb") */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 select-none">
                    <div className="flex items-center flex-wrap gap-y-2">
                        <button 
                            onClick={() => setSelectedFolderId(null)}
                            disabled={selectedFolderId === null}
                            className={`text-2xl md:text-3xl font-bold transition-colors ${selectedFolderId === null ? 'text-white cursor-default' : 'text-gray-500 hover:text-gray-300 cursor-pointer'}`}
                        >
                            Todos os Ativos
                        </button>
                        
                        {folderPath.map((folder, index) => {
                            const isLast = index === folderPath.length - 1;
                            return (
                                <React.Fragment key={folder.id}>
                                    <ChevronRightIcon className="w-8 h-8 text-gray-600 mx-2" />
                                    {isLast && isRenamingFolder && isEditor ? (
                                        <div className="flex items-center gap-2">
                                            <input 
                                                ref={renameFolderInputRef}
                                                type="text" 
                                                value={renameFolderName}
                                                onChange={(e) => setRenameFolderName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleRenameFolder();
                                                    if (e.key === 'Escape') setIsRenamingFolder(false);
                                                }}
                                                className="bg-[#231a38] border border-indigo-500 rounded px-2 text-2xl md:text-3xl font-bold text-white focus:outline-none min-w-[200px]"
                                                autoFocus
                                            />
                                            <button onClick={handleRenameFolder} className="p-1 hover:text-green-400"><SaveIcon className="h-6 w-6"/></button>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-3 group/title">
                                            <span 
                                                onClick={() => !isLast && setSelectedFolderId(folder.id)}
                                                className={`text-2xl md:text-3xl font-bold transition-colors ${isLast ? 'text-white' : 'text-gray-500 hover:text-gray-300 cursor-pointer'}`}
                                            >
                                                {folder.name}
                                            </span>
                                            {isLast && isEditor && (
                                                <div className="flex items-center opacity-0 group-hover/title:opacity-100 transition-opacity gap-2">
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setRenameFolderName(folder.name);
                                                            setIsRenamingFolder(true);
                                                        }}
                                                        className="text-gray-500 hover:text-white p-1"
                                                        title="Renomear"
                                                    >
                                                        <EditIcon className="h-5 w-5" />
                                                    </button>
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteFolder(folder.id);
                                                        }}
                                                        className="text-gray-500 hover:text-red-400 p-1"
                                                        title="Excluir Pasta"
                                                    >
                                                        <TrashIcon className="h-5 w-5" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>

                    {isEditor && (
                        <div className="flex-shrink-0">
                            <UploadButton onUpload={handleImageUpload} onFolderUpload={handleFolderUpload} />
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-between mb-4">
                     <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                        Arquivos
                     </h3>
                     <span className="text-xs text-gray-400 bg-[#231a38] px-2 py-1 rounded-full">{totalImages}</span>
                </div>

                <ImageGallery 
                    images={images} 
                    onDelete={handleImageDelete}
                    onSelect={handleImageSelect}
                    isLoading={isLoading}
                    totalImageCount={totalImages}
                    isEditor={isEditor}
                />

                {/* Infinite Scroll Target */}
                <div ref={observerTarget} className="h-20 flex items-center justify-center mt-8">
                    {isLoadingMore && (
                        <div className="flex items-center gap-3 animate-in fade-in duration-300">
                            <div className="w-5 h-5 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                            <span className="text-xs font-medium text-indigo-300/70 tracking-wide uppercase">Carregando mais...</span>
                        </div>
                    )}
                    {!hasMore && images.length > 0 && (
                        <div className="text-center py-4 opacity-40">
                            <div className="h-px w-12 bg-gray-600 mx-auto mb-4"></div>
                            <p className="text-[10px] text-gray-500 uppercase tracking-[0.2em]">Fim da galeria</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
      </main>

      {selectedImage && (
        <ImageModal 
          image={selectedImage}
          onClose={handleCloseModal}
          onDelete={handleImageDelete}
          isEditor={isEditor}
        />
      )}

      {/* Login Modal */}
      {notification && (
        <div className={`fixed bottom-4 right-4 z-[110] px-6 py-3 rounded-lg shadow-2xl animate-in slide-in-from-bottom-4 duration-300 ${
          notification.type === 'success' ? 'bg-green-600' : 'bg-red-600'
        }`}>
          <p className="text-white font-medium">{notification.message}</p>
        </div>
      )}

      <ConfirmModal 
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
      />

      {showLoginModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="bg-[#231a38] border border-[#342a4d] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fadeIn">
                  <div className="p-6 border-b border-[#342a4d] flex justify-between items-center">
                      <h2 className="text-xl font-bold text-white">Login de Editor</h2>
                      <button onClick={() => setShowLoginModal(false)} className="text-gray-400 hover:text-white">
                          <PlusIcon className="w-6 h-6 rotate-45" />
                      </button>
                  </div>
                  <form onSubmit={handleLogin} className="p-6 flex flex-col gap-4">
                      {authError && (
                          <div className="bg-red-900/30 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm">
                              {authError}
                          </div>
                      )}
                      <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-gray-500 uppercase">E-mail</label>
                          <input 
                              type="email" 
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              required
                              className="bg-[#190f2e] border border-[#342a4d] rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              placeholder="seu@email.com"
                          />
                      </div>
                      <div className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-gray-500 uppercase">Senha</label>
                          <input 
                              type="password" 
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              required
                              className="bg-[#190f2e] border border-[#342a4d] rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              placeholder="••••••••"
                          />
                      </div>
                      <button 
                          type="submit" 
                          disabled={isAuthLoading}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-lg transition-colors mt-2 disabled:opacity-50"
                      >
                          {isAuthLoading ? 'Entrando...' : 'Entrar'}
                      </button>
                      <p className="text-[10px] text-gray-500 text-center mt-2">
                          Acesso restrito para administradores da galeria.
                      </p>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;