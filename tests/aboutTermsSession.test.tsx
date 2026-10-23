import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AboutAppView} from '../src/components/AboutAppView';
import {readSessionDraft,writeSessionDraft,clearSessionDraftsForUser} from '../src/hooks/useSessionDraftState';

const data = new Map<string,string>();
Object.defineProperty(globalThis,'window',{configurable:true,value:{
 sessionStorage:{
  getItem:(key:string)=>data.get(key)??null,
  setItem:(key:string,value:string)=>{data.set(key,value);},
  removeItem:(key:string)=>{data.delete(key);},
  get length(){return data.size;},
  key:(index:number)=>Array.from(data.keys())[index]??null,
 },
}});
const scope='about-flowtask',field='terms-confirmed',user='uid-1';
assert.equal(readSessionDraft(user,scope,field,false),false);
assert.equal(writeSessionDraft(user,scope,field,true),true);
assert.equal(readSessionDraft(user,scope,field,false),true,'aceite da visita permanece durante a sessão');
assert.equal(readSessionDraft('uid-2',scope,field,false),false,'outro usuário não herda aceite');

const common={onConfirm:()=>{},onDecline:async()=>{}};
const pending=renderToStaticMarkup(<AboutAppView {...common} confirmed={false}/>);
assert.ok(pending.includes('policy-reconfirm-title'));
assert.ok(pending.includes('Aceito os termos'));
assert.ok(pending.includes('Não aceito / sair'));
const accepted=renderToStaticMarkup(<AboutAppView {...common} confirmed={true}/>);
assert.ok(!accepted.includes('policy-reconfirm-title'),'não reapresentar diálogo após aceite');
assert.ok(accepted.includes('Sobre o FLOWTASK'),'página continua acessível');

clearSessionDraftsForUser(user);
assert.equal(readSessionDraft(user,scope,field,false),false,'logout limpa aceite da sessão');
console.log('Confirmação na página Sobre: exibição, sessão e isolamento por usuário OK.');
