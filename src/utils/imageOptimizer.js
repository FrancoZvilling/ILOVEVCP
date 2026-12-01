/**
 * Pipeline Client-Side de Procesamiento Multimedia (Sección 3 del Plan).
 * Redimensiona proporcionalmente cualquier imagen a Alta Definición (máx 1280px)
 * y la codifica en formato .webp (con fallback automático a image/jpeg en navegadores antiguos).
 */
export function optimizeImageToWebp(file, maxDimension = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
      return;
    }

    const originalSizeKb = Math.max(1, Math.round(file.size / 1024));
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
      img.onload = () => {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        // Redimensionado proporcional HD sin agrandar imágenes pequeñas
        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          if (targetWidth >= targetHeight) {
            targetHeight = Math.round((targetHeight * maxDimension) / targetWidth);
            targetWidth = maxDimension;
          } else {
            targetWidth = Math.round((targetWidth * maxDimension) / targetHeight);
            targetHeight = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            url: event.target.result,
            originalSizeKb,
            optimizedSizeKb: originalSizeKb,
            width: targetWidth,
            height: targetHeight,
            format: 'ORIGINAL',
            savingsPercent: 0
          });
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // Exportación primaria a image/webp con fallback a image/jpeg
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve({
                url: canvas.toDataURL('image/jpeg', quality),
                originalSizeKb,
                optimizedSizeKb: originalSizeKb,
                width: targetWidth,
                height: targetHeight,
                format: 'WEBP HD',
                savingsPercent: 0
              });
              return;
            }

            const optimizedSizeKb = Math.max(1, Math.round(blob.size / 1024));
            const savingsPercent =
              originalSizeKb > optimizedSizeKb
                ? Math.round(((originalSizeKb - optimizedSizeKb) / originalSizeKb) * 100)
                : 0;

            const webpFileName =
              file.name.replace(/\.[^/.]+$/, '') + '.webp';
            const webpFile = new File([blob], webpFileName, {
              type: blob.type || 'image/webp',
              lastModified: Date.now()
            });

            const objectUrl = URL.createObjectURL(blob);

            resolve({
              url: objectUrl,
              file: webpFile,
              blob,
              originalSizeKb,
              optimizedSizeKb,
              width: targetWidth,
              height: targetHeight,
              format: blob.type === 'image/webp' ? 'WEBP HD' : 'JPEG HD',
              savingsPercent
            });
          },
          'image/webp',
          quality
        );
      };

      img.src = event.target.result;
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Procesa un lote de archivos de imagen en paralelo hacia .webp HD
 */
export async function optimizeMultipleImagesToWebp(files = [], maxDimension = 1280, quality = 0.82) {
  const validFiles = Array.from(files).filter((f) => f && f.type.startsWith('image/'));
  return Promise.all(validFiles.map((f) => optimizeImageToWebp(f, maxDimension, quality)));
}
