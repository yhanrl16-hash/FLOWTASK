// Retired integration: no browser binding, no start/continue/report operations.
// Keep the deployed Durable Object class and its migration for non-destructive retirement.
const retired=()=>Response.json({ok:false,error:'Integração desativada.'},{status:410,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export default {
 async fetch(request,env){
  const pathname=new URL(request.url).pathname;
  if(pathname==='/api/flowtributos'||pathname.startsWith('/api/flowtributos/'))return retired();
  return env.ASSETS.fetch(request);
 }
};
export class FlowTributosJob {
 constructor(ctx){this.storage=ctx.storage;}
 async fetch(){return retired();}
 async alarm(){
  // Stop any previously scheduled work without deleting user reports.
  const meta=await this.storage.get('meta');
  if(meta&&['starting','running','recovering','waiting'].includes(meta.phase)){
   meta.phase='cancelled';
   meta.message='Integração desativada.';
   meta.sessionId=null;
   meta.targetId=null;
   delete meta.nextRetryAt;
   await this.storage.put('meta',meta);
  }
  await this.storage.deleteAlarm();
 }
}
