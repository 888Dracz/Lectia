// Imágenes subidas por la persona (portadas, perfil, ilustraciones): se reducen
// y se guardan como "data URL" dentro de sus propios datos, sin servidor.

/** Abre el selector de imágenes del dispositivo. */
export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

/** Reduce la imagen a un lado máximo y la devuelve como JPEG (o PNG si tiene transparencia). */
export async function imageToDataUrl(file: Blob, maxSide = 900, quality = 0.84): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", quality);
}

export const IMAGE_SIZES = { avatar: 320, banner: 1200, cover: 700, inline: 1000 } as const;

/** Pide una imagen y la devuelve lista para guardar. `null` si se cancela o falla. */
export async function chooseImage(kind: keyof typeof IMAGE_SIZES): Promise<string | null> {
  const file = await pickImageFile();
  if (!file) return null;
  try {
    return await imageToDataUrl(file, IMAGE_SIZES[kind], kind === "inline" ? 0.8 : 0.84);
  } catch {
    return null;
  }
}

export const isImageSrc = (s: string | undefined | null): s is string => !!s && (s.startsWith("data:image/") || s.startsWith("blob:"));
