import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {UserNote} from '../src/services/sharedNotes';
import {buildUserNotesPrintHtml} from '../src/components/NotesView';

const basic={
 id:'note-1',title:'DISTRATOS PARA CONFERÊNCIA',content:'QUADRA 20 LOTE 14',
 color:'#fde68a',updatedAt:'2026-11-17T15:00:00.000Z',
 updatedByName:'Equipe',
} as UserNote;
const short=buildUserNotesPrintHtml([basic],true);
assert.match(short,/Notas do FLOWTASK \(1\)/,'Título da impressão em lote permanece');
assert.match(short,/article class="note-short" style="background-color:#fde68a"/,
 'Nota breve pode ficar inteira na mesma página');
assert.match(short,/article\.note-short\{break-inside:avoid;page-break-inside:avoid\}/);
assert.match(short,/@page\{size:A4;margin:12mm\}/,'Margem compacta aproveita melhor o papel');
assert.match(short,/h1\{[^}]*break-after:avoid/,'Cabeçalho permanece com o início das notas');
assert.doesNotMatch(short,/min-height:70px/,'Não reservar altura vazia para cada anotação');
assert.match(short,/print-color-adjust:exact/,'Cores das notas seguem preservadas na impressão');
assert.match(short,/Última alteração:/,'Autoria e data continuam visíveis');

const manyLines=Array.from({length:55},(_,i)=>'Conferir processo da unidade '+(i+1)).join('\n');
const long=buildUserNotesPrintHtml([{...basic,id:'long',content:manyLines},basic],true);
assert.match(long,/article class="note-long"/,'Nota extensa deve poder ocupar mais de uma página');
assert.match(long,/article\.note-long\{break-inside:auto;page-break-inside:auto\}/,
 'Nota extensa deve começar na primeira página, continuando na seguinte quando necessário');
assert.ok(long.indexOf('Conferir processo da unidade 1')<long.indexOf('QUADRA 20 LOTE 14'),
 'As notas preservam a ordem de impressão');
assert.equal((long.match(/<article /g)||[]).length,2,'Nenhuma nota é duplicada');
assert.match(long,/orphans:3;widows:3/,'Reduz linhas isoladas nas quebras de página');
assert.doesNotMatch(long,/article\{[^}]*break-inside:avoid/,'Regra global não pode empurrar notas grandes para a próxima página');

const oneLineLong=buildUserNotesPrintHtml([{...basic,content:'Processo '.repeat(70)}]);
assert.match(oneLineLong,/article class="note-long"/,'Texto muito longo sem quebras explícitas também divide página');
assert.doesNotMatch(oneLineLong,/Notas do FLOWTASK \(/,'Impressão individual não ganha título de lote');

const escaped=buildUserNotesPrintHtml([{...basic,title:'Nota <importante>',content:'<script>alert("oi")</script> & informação'}]);
assert.match(escaped,/Nota &lt;importante&gt;/);
assert.match(escaped,/&lt;script&gt;alert\(&quot;oi&quot;\)&lt;\/script&gt; &amp; informação/);

const src=readFileSync('src/components/NotesView.tsx','utf8');
assert.ok(src.includes('onClick={()=>printUserNotes(visiblePrintNotes,true)}'),
 'O botão Imprimir todas segue usando o mesmo documento corrigido');
assert.ok(src.includes('printUserNotes([note])'),
 'O botão Imprimir nota também recebe o ajuste de paginação');
console.log('Impressão das notas: primeiro conteúdo sem página em branco, notas longas divididas, notas curtas agrupadas, cores e segurança preservadas.');
