import { ImageAsset, Folder } from '../types';
import { supabase } from './supabase';

export const db = {
  // Storage
  async uploadFile(file: File, path: string): Promise<string> {
    try {
      console.log(`Attempting to upload file to path: ${path}`, { name: file.name, size: file.size, type: file.type });
      
      // Check if bucket exists first (optional but helps diagnose)
      const { data: bucketData, error: bucketError } = await supabase.storage.getBucket('Assets');
      if (bucketError) {
        console.error('Bucket "Assets" check failed:', bucketError);
        if (bucketError.message.includes('not found')) {
          throw new Error('Bucket "Assets" does not exist. Please create it in your Supabase dashboard.');
        }
      }

      const { data, error } = await supabase.storage
        .from('Assets')
        .upload(path, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type
        });

      if (error) {
        console.error('Supabase Storage Error details:', error);
        throw error;
      }

      if (!data) {
        throw new Error('Upload successful but no data returned from Supabase');
      }

      const { data: { publicUrl } } = supabase.storage
        .from('Assets')
        .getPublicUrl(data.path);

      console.log(`Upload successful. Public URL: ${publicUrl}`);
      return publicUrl;
    } catch (err) {
      console.error('Error in uploadFile:', err);
      // If it's a fetch error, it might be CORS or network
      if (err instanceof TypeError && err.message === 'Failed to fetch') {
        const url = import.meta.env.VITE_SUPABASE_URL;
        console.error(`Network error detected. This could be a CORS issue or the Supabase project at ${url} might be unreachable.`);
      }
      throw err;
    }
  },

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      // Use a timeout to prevent hanging forever if Supabase is unreachable
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Tempo de conexão esgotado (Timeout)')), 5000)
      );
      
      const queryPromise = supabase.from('images').select('id').limit(1);
      
      const { data, error } = await Promise.race([queryPromise, timeoutPromise]) as any;
      
      if (error) throw error;
      return { success: true, message: 'Conexão com Supabase (tabela images) estabelecida com sucesso!' };
    } catch (err: any) {
      console.error('Supabase Connection Test Failed:', err);
      return { 
        success: false, 
        message: `Falha na conexão: ${err.message || 'Erro desconhecido'}. Verifique se o seu projeto no Supabase está ativo ou se as credenciais no .env estão corretas.` 
      };
    }
  },

  async deleteFile(path: string): Promise<void> {
    const { error } = await supabase.storage
      .from('Assets')
      .remove([path]);

    if (error) {
      console.error('Error deleting from storage:', error);
    }
  },

  // Images
  async getImages(options: { 
    limit?: number, 
    offset?: number, 
    folderId?: string | null, 
    folderIds?: string[] | null,
    searchQuery?: string 
  } = {}): Promise<{ images: ImageAsset[], totalCount: number }> {
    try {
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout ao buscar imagens')), 8000)
        );

        let query = supabase
          .from('images')
          .select('*', { count: 'exact' });
        
        if (options.folderIds && options.folderIds.length > 0) {
          query = query.in('folder_id', options.folderIds);
        } else if (options.folderId !== undefined && options.folderId !== null) {
          query = query.eq('folder_id', options.folderId);
        }

        if (options.searchQuery) {
          query = query.ilike('name', `%${options.searchQuery}%`);
        }

        query = query.order('created_at', { ascending: false });

        if (options.limit) {
          const from = options.offset || 0;
          const to = from + options.limit - 1;
          query = query.range(from, to);
        }

        const { data, error, count } = await Promise.race([query, timeoutPromise]) as any;
        
        if (error) {
          console.error('Error fetching images:', error);
          return { images: [], totalCount: 0 };
        }
        
        const images = (data || []).map(img => ({
          id: img.id,
          name: img.name,
          url: img.url,
          thumbnailUrl: img.thumbnail_url,
          folderId: img.folder_id,
          variants: img.variants || [],
          createdAt: typeof img.created_at === 'string' ? new Date(img.created_at).getTime() : img.created_at
        }));

        return { images, totalCount: count || 0 };
    } catch (err) {
        console.error('getImages failed:', err);
        return { images: [], totalCount: 0 };
    }
  },

  async getAllImages(): Promise<ImageAsset[]> {
    const { images } = await this.getImages();
    return images;
  },

  async addImages(images: ImageAsset[]): Promise<void> {
    const formattedImages = images.map(img => ({
      id: img.id,
      name: img.name,
      url: img.url,
      thumbnail_url: img.thumbnailUrl,
      folder_id: img.folderId,
      variants: img.variants,
      created_at: new Date(img.createdAt).toISOString()
    }));

    const { error } = await supabase
      .from('images')
      .upsert(formattedImages);

    if (error) {
      console.error('Error adding images:', error);
      throw error;
    }
  },

  async deleteImage(id: string): Promise<void> {
    // 1. Get image to find its storage path
    const { data: image, error: fetchError } = await supabase
      .from('images')
      .select('url, variants')
      .eq('id', id)
      .single();

    if (!fetchError && image) {
      // Try to delete main URL if it's a storage URL
      if (image.url.includes('/storage/v1/object/public/Assets/')) {
        const path = image.url.split('/Assets/').pop();
        if (path) await this.deleteFile(path);
      }
      // Delete variants if they are storage URLs
      if (image.variants && Array.isArray(image.variants)) {
        for (const variant of image.variants) {
          if (variant.url && variant.url.includes('/storage/v1/object/public/Assets/')) {
            const path = variant.url.split('/Assets/').pop();
            if (path) await this.deleteFile(path);
          }
        }
      }
    }

    const { error } = await supabase
      .from('images')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Supabase: Error deleting image:', error);
      throw error;
    }
  },

  async updateImage(image: ImageAsset): Promise<void> {
    const { error } = await supabase
      .from('images')
      .update({
        name: image.name,
        url: image.url,
        thumbnail_url: image.thumbnailUrl,
        folder_id: image.folderId,
        variants: image.variants
      })
      .eq('id', image.id);

    if (error) {
      console.error('Error updating image:', error);
      throw error;
    }
  },

  // Folders
  async getAllFolders(): Promise<Folder[]> {
    try {
        const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout ao buscar pastas')), 5000)
        );
        const query = supabase.from('folders').select('*');
        const { data, error } = await Promise.race([query, timeoutPromise]) as any;
        
        if (error) {
          console.error('Error fetching folders:', error);
          return [];
        }

        return (data || []).map(f => ({
          id: f.id,
          name: f.name,
          parentId: f.parent_id
        }));
    } catch (err) {
        console.error('getAllFolders failed:', err);
        return [];
    }
  },

  async addFolder(folder: Folder): Promise<void> {
    const { error } = await supabase
      .from('folders')
      .upsert({
        id: folder.id,
        name: folder.name,
        parent_id: folder.parentId
      });

    if (error) {
      console.error('Error adding folder:', error);
      throw error;
    }
  },

  async addFolders(folders: Folder[]): Promise<void> {
    const formattedFolders = folders.map(f => ({
      id: f.id,
      name: f.name,
      parent_id: f.parentId
    }));

    const { error } = await supabase
      .from('folders')
      .upsert(formattedFolders);

    if (error) {
      console.error('Error adding folders:', error);
      throw error;
    }
  },

  async updateFolder(folder: Folder): Promise<void> {
    const { error } = await supabase
      .from('folders')
      .update({
        name: folder.name,
        parent_id: folder.parentId
      })
      .eq('id', folder.id);

    if (error) {
      console.error('Error updating folder:', error);
      throw error;
    }
  },

  async deleteFolder(id: string): Promise<void> {
    const { error } = await supabase
      .from('folders')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting folder:', error);
      throw error;
    }
  },

  // Settings
  async getSetting(key: string): Promise<any> {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      console.error('Error fetching setting:', error);
      return null;
    }

    return data?.value;
  },

  async saveSetting(key: string, value: any): Promise<void> {
    const { error } = await supabase
      .from('settings')
      .upsert({ key, value });

    if (error) {
      console.error('Error saving setting:', error);
      throw error;
    }
  }
};
