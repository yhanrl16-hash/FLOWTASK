import {getProcessCategoryEmblem} from '../utils/processCategoryEmblem';

type Props={category:unknown;size:'list'|'detail'};

/** Emblema informativo: sem interação, sem persistência e sem alterar a categoria. */
export function ProcessCategoryEmblem({category,size}:Props){
  const emblem=getProcessCategoryEmblem(category);
  if(!emblem)return null;
  const pixels=size==='detail'?36:32;
  // Mostra o escudo central da arte de perfil; a categoria já está escrita na interface.
  return (
    <span className="relative inline-block shrink-0 overflow-hidden rounded-md align-middle" style={{width:pixels,height:pixels}}>
      <img
        src={emblem.src}
        alt={emblem.label}
        title={emblem.label}
        width={pixels}
        height={pixels}
        decoding="async"
        loading={size==='list'?'lazy':'eager'}
        className="absolute block max-w-none"
        style={{width:'181%',height:'181%',maxWidth:'none',left:'50%',top:'-15%',transform:'translateX(-50%)'}}
      />
    </span>
  );
}
