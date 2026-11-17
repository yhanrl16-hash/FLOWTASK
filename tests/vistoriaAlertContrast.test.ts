import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contrastRatio,parseCssColor,MIN_FORM_CONTRAST} from '../src/utils/globalContrastGuard';

const css=readFileSync('src/index.css','utf8');
const component=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');

const findColor=(selector:string,property:'background'|'color'):string=>{
  const start=css.indexOf(selector+' {');
  assert.notEqual(start,-1,`Regra ausente: ${selector}`);
  const end=css.indexOf('}',start);
  const rule=css.slice(start,end);
  const match=rule.match(new RegExp(`(?:^|\\n)\\s*${property}:\\s*(#[0-9a-f]{6})`,'i'));
  assert.ok(match,`Propriedade ${property} não encontrada em ${selector}`);
  return match[1];
};
const ratio=(foreground:string,background:string):number=>{
  const fg=parseCssColor(foreground),bg=parseCssColor(background);
  assert.ok(fg&&bg,'Cor CSS inválida');
  return contrastRatio(fg,bg);
};
for(const variant of ['valid','expired']){
  const root=`.flowtask-app .ft-vistoria-alert.ft-vistoria-alert--${variant}`;
  assert.match(component,new RegExp(`ft-vistoria-alert--${variant}`));
  const foreground=findColor(root,'color');
  const background=findColor(root,'background');
  assert.ok(ratio(foreground,background)>=MIN_FORM_CONTRAST,`Alerta ${variant}: texto abaixo de WCAG AA`);
  const badge=`.flowtask-app .ft-vistoria-alert.ft-vistoria-alert--${variant} .ft-vistoria-alert__badge`;
  const pill=variant==='valid'?badge:`.flowtask-app .ft-vistoria-alert.ft-vistoria-alert--expired :is(.ft-vistoria-alert__badge,.ft-vistoria-alert__action)`;
  assert.ok(ratio(findColor(pill,'color'),findColor(pill,'background'))>=MIN_FORM_CONTRAST,`Prazo ${variant}: contraste insuficiente`);
}
assert.match(component,/ft-vistoria-alert__badge/);
assert.match(component,/ft-vistoria-alert__action/);
assert.match(css,/ft-vistoria-alert--valid :is\(h4,p,strong\)/);
assert.match(css,/ft-vistoria-alert--expired :is\(h4,p,strong\)/);
console.log('Avisos de vistoria válida/vencida: contraste WCAG AA e badges legíveis OK.');
