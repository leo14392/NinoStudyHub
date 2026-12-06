export interface AttachedImage {
  data: string;
  mimeType: string;
  previewUrl: string;
}

export function compressImage(file: File, maxDim = 1280, quality = 0.8): Promise<AttachedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));

        ctx.drawImage(img, 0, 0, width, height);
        const previewUrl = canvas.toDataURL('image/jpeg', quality);
        const data = previewUrl.split(',')[1];
        resolve({ data, mimeType: 'image/jpeg', previewUrl });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}