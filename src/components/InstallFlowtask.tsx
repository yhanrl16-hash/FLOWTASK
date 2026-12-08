import React from 'react';

/** Installation is owned by the browser: never intercept beforeinstallprompt. */
export function InstallFlowtask(){
 const standalone=typeof window!=='undefined'&&(window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true);
 return <section aria-label="Instalação do FLOWTASK" className="mt-5 rounded-xl border border-neutral-700 bg-neutral-900/50 p-4 sm:p-5"><h2 className="text-base font-semibold text-white">FLOWTASK como aplicativo</h2>{standalone?<p className="mt-2 text-sm text-emerald-300">FLOWTASK em modo aplicativo.</p>:<p className="mt-2 text-sm text-neutral-300">Para instalar, utilize o ícone nativo de instalação à direita da barra de endereços do Chrome ou Edge, quando disponível. Caso não apareça, consulte a opção de instalação no menu do navegador.</p>}<p className="mt-2 text-xs text-neutral-300">O aplicativo usa a mesma autenticação e os mesmos dados compartilhados. A instalação não habilita funcionamento offline.</p></section>;
}
