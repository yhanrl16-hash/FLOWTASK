const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const admin=require('firebase-admin');
const UNSPLASH_ACCESS_KEY=defineSecret('UNSPLASH_ACCESS_KEY');
const queries={futuristic:'futuristic architecture',space:'space galaxy',office:'modern corporate office interior',nature:'mountain landscape',minimal:'minimalist architecture',seasonal:'Christmas lights'};
const cache=new Map(),limits=new Map(),downloads=new Map();
async function authorize(request){
 const auth=request.auth;
 if(!auth?.uid||auth.token.email_verified!==true)throw new HttpsError('unauthenticated','Entre com conta verificada.');
 const db=admin.firestore(),profile=(await db.collection('flowtaskAccounts').doc(auth.uid).get()).data();
 if(!profile?.active||typeof profile.departmentId!=='string'||!profile.departmentId.trim()||String(profile.email||'').trim().toLowerCase()!==String(auth.token.email||'').trim().toLowerCase())throw new HttpsError('permission-denied','Conta sem acesso ativo.');
 if(!(await db.collection('flowtaskDepartments').doc(profile.departmentId).get()).data()?.active)throw new HttpsError('permission-denied','Departamento inativo.');
 return auth.uid;
}
function link(value){try{const u=new URL(value);if(u.origin!=='https://unsplash.com'||u.username||u.password)return '';u.searchParams.set('utm_source','flowtask');u.searchParams.set('utm_medium','referral');return u.href;}catch{return '';}}
function image(value){try{const u=new URL(value);return u.origin==='https://images.unsplash.com'&&/^\/photo-\d+-[a-f0-9]+$/.test(u.pathname)?u.href:'';}catch{return '';}}
async function get(url){
 const secret=UNSPLASH_ACCESS_KEY.value();
 if(!secret)throw new HttpsError('failed-precondition','Unsplash ainda não configurado.');
 let response;
 try{response=await fetch(url,{headers:{Authorization:'Client-ID '+secret,'Accept-Version':'v1'},signal:AbortSignal.timeout(8000)});}catch{throw new HttpsError('unavailable','Unsplash indisponível.');}
 if(response.status===429||response.status===403)throw new HttpsError('resource-exhausted','Cota ou autorização do Unsplash indisponível.');
 if(!response.ok)throw new HttpsError('unavailable','Consulta Unsplash indisponível.');
 return response.json();
}
exports.searchUnsplashWallpapers=onCall({secrets:[UNSPLASH_ACCESS_KEY],maxInstances:2,timeoutSeconds:20},async request=>{
 const uid=await authorize(request),category=request.data?.category,page=request.data?.page;
 if(typeof category!=='string'||!Object.hasOwn(queries,category)||!Number.isInteger(page)||page<1||page>5)throw new HttpsError('invalid-argument','Categoria ou página inválida.');
 const key=category+':'+page,now=Date.now(),previous=cache.get(key);
 if(previous&&previous.expires>now)return previous.data;
 for(const [id,t] of limits)if(now-t>60000)limits.delete(id);
 if(limits.has(uid)||limits.size>=500)throw new HttpsError('resource-exhausted','Aguarde antes de pesquisar novamente.');
 limits.set(uid,now);
 const url=new URL('https://api.unsplash.com/search/photos');
 url.search=new URLSearchParams({query:queries[category],orientation:'landscape',content_filter:'high',page:String(page),per_page:'12'}).toString();
 const body=await get(url);
 const photos=(Array.isArray(body.results)?body.results:[]).flatMap(p=>{
  const wallpaper=image(p.urls?.regular),thumbnail=image(p.urls?.small),source=link(p.links?.html),authorUrl=link(p.user?.links?.html);
  if(!wallpaper||!thumbnail||!source||!authorUrl||typeof p.id!=='string'||!/^[\w-]{1,64}$/.test(p.id)||!p.user?.name)return [];
  try{const d=new URL(p.links.download_location);if(d.origin!=='https://api.unsplash.com'||d.pathname!=='/photos/'+p.id+'/download')return [];downloads.set(p.id,{url:d.href,expires:now+24*3600000});}catch{return [];}
  return [{provider:'unsplash',id:p.id,wallpaper,thumbnail,page:source,authorUrl,title:String(p.alt_description||p.description||'Fotografia Unsplash').slice(0,180),photographer:String(p.user.name).slice(0,250),license:'Unsplash License',licenseUrl:'https://unsplash.com/license'}];
 });
 for(const [id,d] of downloads)if(d.expires<=now)downloads.delete(id);
 const data={photos,hasNext:page<5&&page<Number(body.total_pages)};
 cache.set(key,{data,expires:now+3600000});
 return data;
});
exports.selectUnsplashWallpaper=onCall({secrets:[UNSPLASH_ACCESS_KEY],maxInstances:2,timeoutSeconds:20},async request=>{
 await authorize(request);const id=request.data?.id;
 if(typeof id!=='string'||!/^[\w-]{1,64}$/.test(id))throw new HttpsError('invalid-argument','Foto inválida.');
 // Lookup on a cold instance to obtain the original download_location, never accept client URLs.
 let d=downloads.get(id);
 if(!d||d.expires<=Date.now()){
  const p=await get('https://api.unsplash.com/photos/'+encodeURIComponent(id));
  const u=new URL(p.links?.download_location||'');
  if(u.origin!=='https://api.unsplash.com'||u.pathname!=='/photos/'+id+'/download')throw new HttpsError('unavailable','Registro da seleção indisponível.');
  d={url:u.href};
 }
 await get(d.url);return {registered:true};
});
