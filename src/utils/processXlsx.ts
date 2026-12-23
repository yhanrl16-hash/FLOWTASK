// Minimal OOXML worksheet transport. All exported cells are strings, never formulas.
const enc=new TextEncoder(),dec=new TextDecoder();
const esc=(s:unknown)=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const col=(i:number):string=>i<26?String.fromCharCode(65+i):col(Math.floor(i/26)-1)+col(i%26);
const crc=(bytes:Uint8Array)=>{let n=-1;for(const b of bytes){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^-1)>>>0;};
function zip(files:Record<string,string>):Uint8Array{
 const local:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0,centralSize=0;
 for(const [name,content] of Object.entries(files)){
  const key=enc.encode(name),data=enc.encode(content),sum=crc(data);
  const l=new Uint8Array(30+key.length+data.length),v=new DataView(l.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,sum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,key.length,true);l.set(key,30);l.set(data,30+key.length);
  const c=new Uint8Array(46+key.length),w=new DataView(c.buffer);
  w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint32(16,sum,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,key.length,true);w.setUint32(42,offset,true);c.set(key,46);
  local.push(l);central.push(c);offset+=l.length;centralSize+=c.length;
 }
 const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
 const result=new Uint8Array(offset+centralSize+22);let pos=0;for(const chunk of [...local,...central,end]){result.set(chunk,pos);pos+=chunk.length;}return result;
}
const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNs='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNs='http://schemas.openxmlformats.org/package/2006/relationships';
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const cell=(r:number,c:number,v:unknown)=>'<c r="'+col(c)+r+'" s="1" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
const row=(r:number,values:readonly unknown[])=>'<row r="'+r+'">'+values.map((v,c)=>cell(r,c,v)).join('')+'</row>';
export type ProcessXlsxSheet={name:string;color?:string;headers:readonly string[];rows:readonly (readonly unknown[])[]};
/** Mantém Processos como primeira aba importável; nomes Excel válidos, únicos e estáveis. */
export function workbookSheetNames(names:readonly string[]):string[]{
 const seen=new Set<string>();
 return names.map((name,i)=>{
  const base=String(name||'').replace(/[\\/?*:[\]\u0000-\u001f]/g,' ').trim().replace(/^'+|'+$/g,'').trim()||('Processo '+(i+1));
  let label=base.slice(0,31).replace(/'+$/g,'').trimEnd()||('Processo '+(i+1)),suffix=1;
  while(seen.has(label.toLocaleLowerCase('pt-BR'))){const tail=' ('+(++suffix)+')';label=base.slice(0,31-tail.length)+tail;}
  seen.add(label.toLocaleLowerCase('pt-BR'));return label;
 });
}
export function buildProcessXlsx(headers:readonly string[],rows:readonly (readonly unknown[])[],additionalSheets:readonly ProcessXlsxSheet[]=[]):Uint8Array{
 const sheets:ProcessXlsxSheet[]=[{name:'Processos',headers,rows},...additionalSheets];
 if(sheets.length>10001||sheets.some(sheet=>sheet.rows.length>10000))throw Error('Limite de 10.000 processos.');
 const names=workbookSheetNames(sheets.map(s=>s.name));
 const files:Record<string,string>={
 '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
 '_rels/.rels':xml+'<Relationships xmlns="'+pkgNs+'"><Relationship Id="rId1" Type="'+relNs+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':xml+'<workbook xmlns="'+sheetNs+'" xmlns:r="'+relNs+'"><sheets>'+names.map((name,i)=>'<sheet name="'+esc(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
 'xl/_rels/workbook.xml.rels':xml+'<Relationships xmlns="'+pkgNs+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relNs+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+relNs+'/styles" Target="styles.xml"/></Relationships>',
 'xl/styles.xml':xml+'<styleSheet xmlns="'+sheetNs+'"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
 };
 for(const [i,sheet] of sheets.entries()){
  if(!sheet.headers.length)throw Error('Aba sem cabeçalhos.');
  const color=sheet.color&&/^[A-F0-9]{8}$/i.test(sheet.color)?'<sheetPr><tabColor rgb="'+sheet.color+'"/></sheetPr>':'';
  files['xl/worksheets/sheet'+(i+1)+'.xml']=xml+'<worksheet xmlns="'+sheetNs+'">'+color+'<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+sheet.headers.length+'" width="25" style="1" customWidth="1"/></cols><sheetData>'+row(1,sheet.headers)+sheet.rows.map((r,j)=>row(j+2,r)).join('')+'</sheetData><autoFilter ref="A1:'+col(sheet.headers.length-1)+Math.max(1,sheet.rows.length+1)+'"/></worksheet>';
 }
 return zip(files);
}
async function unzipSelected(buffer:ArrayBuffer):Promise<Map<string,string>>{
 const bytes=new Uint8Array(buffer),v=new DataView(buffer);if(bytes.length>20*1024*1024)throw Error('Excel excede 20 MB.');
 let end=bytes.length-22;while(end>=Math.max(0,bytes.length-65557)&&v.getUint32(end,true)!==0x06054b50)end--;
 if(end<0||end+22>bytes.length||v.getUint32(end,true)!==0x06054b50)throw Error('Arquivo XLSX inválido.');
 const count=v.getUint16(end+10,true);let pos=v.getUint32(end+16,true),total=0;const result=new Map<string,string>();
 for(let i=0;i<count;i++){
  if(pos+46>bytes.length||v.getUint32(pos,true)!==0x02014b50)throw Error('Estrutura ZIP inválida.');
  const method=v.getUint16(pos+10,true),packed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true);
  const name=dec.decode(bytes.slice(pos+46,pos+46+nl));pos+=46+nl+extra+comment;
  if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name))continue;
  total+=size;if(total>60*1024*1024||offset+30>bytes.length||v.getUint32(offset,true)!==0x04034b50)throw Error('Arquivo XLSX excede o limite ou está corrompido.');
  const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);if(start+packed>bytes.length)throw Error('Entrada ZIP truncada.');
  let raw=bytes.slice(start,start+packed);
  if(method===8){const stream=new Blob([raw.slice().buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));const reader=stream.getReader();const chunks:Uint8Array[]=[];let length=0;for(;;){const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>size){await reader.cancel();throw Error('Limite de descompressão excedido.');}chunks.push(part.value);}raw=new Uint8Array(length);let p=0;for(const chunk of chunks){raw.set(chunk,p);p+=chunk.length;}}
  else if(method!==0)throw Error('Compressão XLSX não suportada.');
  if(raw.length!==size)throw Error('Tamanho XML inválido.');result.set(name,dec.decode(raw));
 }
 return result;
}
export async function readProcessXlsx(buffer:ArrayBuffer):Promise<string[][]>{
 const files=await unzipSelected(buffer);
 const parse=(name:string)=>{const source=files.get(name);if(!source||/<!DOCTYPE/i.test(source))throw Error('XML ausente ou inválido: '+name);const doc=new DOMParser().parseFromString(source,'application/xml');if(doc.querySelector('parsererror'))throw Error('XML inválido.');return doc;};
 const elements=(doc:Document|Element,name:string)=>Array.from(doc.getElementsByTagNameNS('*',name));
 const book=parse('xl/workbook.xml'),rels=parse('xl/_rels/workbook.xml.rels');
 const sheets=elements(book,'sheet'),sheet=sheets.find(s=>s.getAttribute('name')==='Processos')||sheets.find(s=>s.getAttribute('state')!=='hidden');if(!sheet)throw Error('Planilha Processos não localizada.');
 const target=elements(rels,'Relationship').find(r=>r.getAttribute('Id')===sheet.getAttributeNS(relNs,'id'))?.getAttribute('Target')||'';
 const name=target.startsWith('/')?target.slice(1):'xl/'+target;
 const data=parse(name),shared=files.has('xl/sharedStrings.xml')?elements(parse('xl/sharedStrings.xml'),'si').map(s=>elements(s,'t').map(t=>t.textContent||'').join('')):[];
 const rows:string[][]=[];for(const r of elements(data,'row')){
  const values:string[]=[];for(const c of elements(r,'c')){
   const m=(c.getAttribute('r')||'').match(/^([A-Z]+)\d+$/);if(!m)continue;let i=0;for(const ch of m[1])i=i*26+ch.charCodeAt(0)-64;i--;if(i>=200)throw Error('Planilha contém colunas além do limite.');
   if(elements(c,'f').length)throw Error('Substitua fórmulas por valores antes de importar.');
   const type=c.getAttribute('t'),raw=elements(c,'v')[0]?.textContent||'';
   values[i]=type==='s'?(shared[Number(raw)]??''):type==='inlineStr'?elements(c,'t').map(t=>t.textContent||'').join(''):raw;
  }if(values.some(v=>v?.trim()))rows.push(Array.from({length:values.length},(_,i)=>values[i]||''));if(rows.length>10001)throw Error('Limite de 10.000 processos.');
 }
 const width=rows[0]?.length||0;return rows.map(r=>Array.from({length:Math.max(width,r.length)},(_,i)=>r[i]||''));
}
