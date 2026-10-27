import {MUNICIPAL_PREFEITURAS} from './municipalTransferFee';
export type CommentSupplier={nome:string;uf:string;codigo:string};
const normalize=(value:string)=>value.trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
const key=(name:string)=>normalize(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const storageKey=(userId:string)=>'flowtask:comment-suppliers:v1:'+encodeURIComponent(userId);
export function validateCommentSupplier(input:CommentSupplier):CommentSupplier{
 const supplier={nome:normalize(input.nome),uf:normalize(input.uf),codigo:normalize(input.codigo)};
 if(!supplier.nome||supplier.nome.length>160)throw Error('Informe o nome do fornecedor, com até 160 caracteres.');
 if(supplier.uf&&!['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].includes(supplier.uf))throw Error('Informe uma UF brasileira válida.');
 if(supplier.codigo.length>40)throw Error('O código pode ter até 40 caracteres.');
 return supplier;
}
export function commentSupplierOptions(custom:CommentSupplier[]):CommentSupplier[]{
 const options:CommentSupplier[]=MUNICIPAL_PREFEITURAS.map(({nome,uf,codigo})=>({nome,uf,codigo}));
 for(const value of custom){try{const supplier=validateCommentSupplier(value);if(!options.some(item=>key(item.nome)===key(supplier.nome)))options.push(supplier);}catch{/* Ignore malformed local entries, preserving the built-in catalog. */}}
 return options;
}
export function addCommentSupplier(custom:CommentSupplier[],input:CommentSupplier):CommentSupplier[]{
 const supplier=validateCommentSupplier(input);
 if(commentSupplierOptions(custom).some(item=>key(item.nome)===key(supplier.nome)))throw Error('Este fornecedor já está na lista. Selecione a opção existente.');
 return [...custom,supplier];
}
export function loadCommentSuppliers(userId:string):CommentSupplier[]{
 if(!userId||typeof localStorage==='undefined')return [];
 try{const data:unknown=JSON.parse(localStorage.getItem(storageKey(userId))||'[]');if(!Array.isArray(data))return [];return commentSupplierOptions(data).slice(MUNICIPAL_PREFEITURAS.length);}catch{return [];}
}
export function saveCommentSuppliers(userId:string,suppliers:CommentSupplier[]):void{
 if(!userId)throw Error('Usuário não identificado para salvar o fornecedor.');
 try{localStorage.setItem(storageKey(userId),JSON.stringify(suppliers));}catch{throw Error('Não foi possível salvar no navegador. Verifique se o armazenamento está disponível.');}
}
