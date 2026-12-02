/** Browser-local FLOWTASK brand icon: an appearance preference, never Firebase data. */
export const BRAND_IMAGE_KEY='flowtask_brand_image_v1';
export const BRAND_IMAGE_CHANGED='flowtask:brand-image-changed';
export const MAX_BRAND_FILE_BYTES=5*1024*1024;
export const MAX_SAVED_BRAND_LENGTH=350_000;
const allowedTypes=new Set(['image/png','image/jpeg','image/webp']);

export function validateBrandFile(file:Pick<File,'type'|'size'>):void{
 if(!allowedTypes.has(file.type))throw new Error('Selecione uma imagem PNG, JPG ou WebP.');
 if(file.size===0)throw new Error('O arquivo está vazio.');
 if(file.size>MAX_BRAND_FILE_BYTES)throw new Error('A imagem deve ter no máximo 5 MB.');
}

export function validBrandDataUrl(value:string):boolean{
 return value.length<=MAX_SAVED_BRAND_LENGTH && /^data:image\/png;base64,[a-zA-Z0-9+/]+={0,2}$/.test(value);
}

export function readBrandImage():string|null{
 try {
  const value=localStorage.getItem(BRAND_IMAGE_KEY);
  return value&&validBrandDataUrl(value)?value:null;
 }catch{return null;}
}

export function saveBrandImage(dataUrl:string):void{
 if(!validBrandDataUrl(dataUrl))throw new Error('Imagem inválida ou muito grande para salvar no navegador.');
 try{localStorage.setItem(BRAND_IMAGE_KEY,dataUrl);}
 catch{throw new Error('O navegador não permitiu salvar o ícone. Verifique o espaço e as permissões do armazenamento local.');}
 window.dispatchEvent(new Event(BRAND_IMAGE_CHANGED));
}

export function clearBrandImage():void{
 try{localStorage.removeItem(BRAND_IMAGE_KEY);}
 catch{throw new Error('O navegador não permitiu restaurar o ícone.');}
 window.dispatchEvent(new Event(BRAND_IMAGE_CHANGED));
}

/** Downscale large photos, strip EXIF/metadata and store a compact PNG. */
export async function prepareBrandImage(file:File):Promise<string>{
 validateBrandFile(file);
 return new Promise<string>((resolve,reject)=>{
  const image=new Image();
  const url=URL.createObjectURL(file);
  const release=()=>URL.revokeObjectURL(url);
  image.onerror=()=>{release();reject(new Error('Não foi possível abrir a imagem. Escolha um PNG, JPG ou WebP válido.'));};
  image.onload=()=>{
   try{
    if(!image.naturalWidth||!image.naturalHeight)throw new Error('Imagem sem dimensões válidas.');
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=160;
    const context=canvas.getContext('2d');
    if(!context)throw new Error('O navegador não suporta o processamento da imagem.');
    const ratio=Math.min(160/image.naturalWidth,160/image.naturalHeight);
    const width=Math.max(1,Math.round(image.naturalWidth*ratio));
    const height=Math.max(1,Math.round(image.naturalHeight*ratio));
    context.imageSmoothingEnabled=true;
    context.imageSmoothingQuality='high';
    context.clearRect(0,0,160,160);
    context.drawImage(image,(160-width)/2,(160-height)/2,width,height);
    const dataUrl=canvas.toDataURL('image/png');
    if(!validBrandDataUrl(dataUrl))throw new Error('A imagem processada ficou grande demais.');
    resolve(dataUrl);
   }catch(e){reject(e);}
   finally{release();}
  };
  image.src=url;
 });
}
