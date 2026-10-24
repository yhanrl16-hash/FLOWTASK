/** Browser-local FLOWTASK app mark. Never upload user images to Firestore or source control. */
export const APP_ICON_KEY = 'flowtask_app_icon_v1';
export const APP_ICON_CHANGE_EVENT = 'flowtask-app-icon-changed';
export const MAX_APP_ICON_BYTES = 2 * 1024 * 1024;
const safeIcon = (value: string): boolean =>
 /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) && value.length < 150000;

export function getAppIcon(): string | null {
 try {
  if (typeof localStorage === 'undefined') return null;
  const value = localStorage.getItem(APP_ICON_KEY);
  return value && safeIcon(value) ? value : null;
 } catch { return null; }
}
export function saveAppIcon(value: string): void {
 if (!safeIcon(value)) throw new Error('O ícone precisa ser uma imagem PNG otimizada.');
 localStorage.setItem(APP_ICON_KEY, value);
 if (typeof window !== 'undefined') window.dispatchEvent(new Event(APP_ICON_CHANGE_EVENT));
}
export function clearAppIcon(): void {
 localStorage.removeItem(APP_ICON_KEY);
 if (typeof window !== 'undefined') window.dispatchEvent(new Event(APP_ICON_CHANGE_EVENT));
}

/** Converts a selected PNG/JPG/WebP into a small PNG; rejects SVG and oversized files. */
export async function appIconFromFile(file: File): Promise<string> {
 if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
  throw new Error('Selecione um arquivo PNG, JPG ou WebP.');
 if (!file.size || file.size > MAX_APP_ICON_BYTES)
  throw new Error('O arquivo deve ter até 2 MB.');
 const url = URL.createObjectURL(file);
 try {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
   image.onload = () => resolve();
   image.onerror = () => reject(new Error('Não foi possível abrir a imagem escolhida.'));
   image.src = url;
  });
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 12000 || image.naturalHeight > 12000)
   throw new Error('As dimensões da imagem são inválidas ou excessivas.');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador não suporta a preparação do ícone.');
  const scale = Math.min(160 / image.naturalWidth, 160 / image.naturalHeight);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  ctx.clearRect(0, 0, 160, 160);
  ctx.drawImage(image, (160 - width) / 2, (160 - height) / 2, width, height);
  const result = canvas.toDataURL('image/png');
  if (!safeIcon(result)) throw new Error('A imagem otimizada ainda ficou grande. Escolha outra.');
  return result;
 } finally { URL.revokeObjectURL(url); }
}
