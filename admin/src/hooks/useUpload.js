import { useState } from 'react';
import { toast } from 'sonner';
import { storageName } from '../components/common/StorageBadge.jsx';
import { api, errorMessage } from '../lib/api.js';
import { useMaxFileSizeMb } from './useMaxFileSizeMb.js';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Uploads one file with progress. Returns the stored asset, or null if it failed. */
export function useUpload() {
  const [progress, setProgress] = useState(null);
  const maxFileSizeMb = useMaxFileSizeMb();

  async function upload(file, { category, itemName, role }) {
    const isResume = category === 'resume';
    const allowed = isResume ? ['application/pdf'] : IMAGE_TYPES;
    if (!allowed.includes(file.type)) {
      toast.error(isResume ? 'Resume must be a PDF file' : 'Only JPG, PNG or WebP images are allowed');
      return null;
    }
    if (file.size > maxFileSizeMb * 1024 * 1024) {
      toast.error(`"${file.name}" is larger than ${maxFileSizeMb}MB`);
      return null;
    }

    const form = new FormData();
    form.append('category', category);
    if (itemName) form.append('itemName', itemName);
    if (role) form.append('role', role);
    form.append('file', file);

    setProgress(0);
    try {
      const { data } = await api.post('/admin/uploads', form, {
        timeout: 120000,
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      toast.success(`"${file.name}" uploaded to ${storageName(data.data.driver)}`);
      return data.data;
    } catch (error) {
      toast.error(errorMessage(error));
      return null;
    } finally {
      setProgress(null);
    }
  }

  return { upload, progress, uploading: progress !== null, maxFileSizeMb };
}
