/** Only canonical Pexels photo CDN URLs may enter CSS backgrounds. */
export const PEXELS_CATEGORIES=[['futuristic','Futurista'],['space','Universo'],['office','Corporativo'],['nature','Natureza'],['minimal','Minimalista'],['seasonal','Sazonal']] as const;
export type PexelsCategory=typeof PEXELS_CATEGORIES[number][0];
export type PexelsPhoto={id:number;photographer:string;page:string;thumbnail:string;wallpaper:string;alt:string};
export const validPexelsWallpaper=(value:unknown):value is string=>{
 if(typeof value!=='string'||value.length>500)return false;
 try{const u=new URL(value);return u.origin==='https://images.pexels.com'&&/^\/photos\/\d+\/pexels-photo-\d+\.jpeg$/.test(u.pathname)&&!u.username&&!u.password&&!u.hash&&!/["'()\s\\]/.test(value)&&u.search==='?auto=compress&cs=tinysrgb&w=2560';}catch{return false;}
};
export const FUTURISTIC_PRESET={themeId:'midnight',cardOpacity:35,photoOverlay:30,cardBlur:0} as const;
