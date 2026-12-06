const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const admin=require('firebase-admin');
const PEXELS_API_KEY=defineSecret('PEXELS_API_KEY');
const queries={futuristic:'dark futuristic technology neon',space:'dark space galaxy',office:'dark modern office',nature:'dark landscape forest',minimal:'dark abstract minimal',seasonal:'Christmas dark lights'};
const cache=new Map(),limits=new Map(),pending=new Map();
const safePhoto=p=>{
 if(!Number.isSafeInteger(p?.id)||p.id<=0)return null;
 try{
  const u=new URL(p.src?.large2x||p.src?.original||'');
  const page=new URL(p.url);
  if(u.origin!=='https://images.pexels.com'||!/^\/photos\/\d+\/pexels-photo-\d+\.jpeg$/.test(u.pathname)||page.origin!=='https://www.pexels.com'||!page.pathname.startsWith('/photo/'))return null;
  const base=u.origin+u.pathname+'?auto=compress&cs=tinysrgb&w=';
  return {id:p.id,photographer:String(p.photographer||'Fotógrafo Pexels').slice(0,120),page:page.href,thumbnail:base+'480',wallpaper:base+'2560',alt:String(p.alt||'Fotografia Pexels').slice(0,160)};
 }catch{return null;}
};
exports.searchPexelsWallpapers=onCall({secrets:[PEXELS_API_KEY],timeoutSeconds:20,maxInstances:3},async request=>{
 const auth=request.auth;
 if(!auth?.uid||auth.token.email_verified!==true)throw new HttpsError('unauthenticated','Entre no FLOWTASK com uma conta verificada.');
 const db=admin.firestore(),profile=(await db.collection('flowtaskAccounts').doc(auth.uid).get()).data();
 if(!profile?.active||typeof profile.departmentId!=='string'||!profile.departmentId.trim()||String(profile.email||'').trim().toLowerCase()!==String(auth.token.email||'').trim().toLowerCase())throw new HttpsError('permission-denied','Conta sem acesso ativo.');
 const department=(await db.collection('flowtaskDepartments').doc(profile.departmentId).get()).data();
 if(!department?.active)throw new HttpsError('permission-denied','Departamento inativo.');
 const category=request.data?.category,page=request.data?.page;
 if(typeof category!=='string'||!Object.hasOwn(queries,category)||!Number.isInteger(page)||page<1||page>5)throw new HttpsError('invalid-argument','Categoria ou página inválida.');
 const now=Date.now(),key=category+':'+page,previous=cache.get(key);
 if(previous&&previous.expires>now)return previous.data;
 for(const [uid,at] of limits)if(now-at>60000)limits.delete(uid);
 if(limits.has(auth.uid))throw new HttpsError('resource-exhausted','Aguarde um minuto antes de uma nova pesquisa não armazenada em cache.');
 if(limits.size>=500)throw new HttpsError('resource-exhausted','Pesquisa temporariamente ocupada.');
 limits.set(auth.uid,now);
 const secret=PEXELS_API_KEY.value();
 if(!secret)throw new HttpsError('failed-precondition','API Pexels ainda não configurada.');
 if(pending.has(key))return pending.get(key);
 const run=(async()=>{
  const url=new URL('https://api.pexels.com/v1/search');
  url.search=new URLSearchParams({query:queries[category],orientation:'landscape',size:'large',per_page:'12',page:String(page)}).toString();
  let res;
  try{res=await fetch(url,{headers:{Authorization:secret},signal:AbortSignal.timeout(12000)});}catch{throw new HttpsError('unavailable','Galeria Pexels indisponível.');}
  if(res.status===429)throw new HttpsError('resource-exhausted','Cota Pexels atingida.');
  if(!res.ok)throw new HttpsError('unavailable','Não foi possível consultar a galeria Pexels.');
  const body=await res.json(),photos=(Array.isArray(body.photos)?body.photos:[]).map(safePhoto).filter(Boolean);
  const data={photos,hasNext:page<5&&Boolean(body.next_page)};
  cache.set(key,{expires:Date.now()+24*60*60*1000,data});
  return data;
 })();
 pending.set(key,run);
 try{return await run;}finally{pending.delete(key);}
});
