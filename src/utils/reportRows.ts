/** Hide blank optional values, empty monetary launches and repeated labels from printed reports.
 * Essential calculated totals should use dedicated mandatory rows, not this helper.
 */
const emptyText=(s:unknown)=>s===null||s===undefined||String(s).trim()===''||/^(não informad[oa]|n\/a|s\/n|—|-)$/.test(String(s).trim().toLocaleLowerCase('pt-BR'));
export const hasReportValue=(value:unknown):boolean=>!emptyText(value);
export const hasPostedAmount=(amount:unknown):boolean=>typeof amount==='number'&&Number.isFinite(amount)&&Math.round(amount*100)!==0;
export function compactReportPairs(rows:string[][]):string[][]{
 const seen=new Set<string>(),pairs:string[][]=[];
 for(const row of rows){
  for(let i=0;i<row.length;i+=2){
   const label=(row[i]||'').trim(),value=(row[i+1]||'').trim(),key=label.toLocaleLowerCase('pt-BR');
   if(!label||emptyText(value)||seen.has(key))continue;
   seen.add(key);pairs.push([label,value]);
  }
 }
 const result:string[][]=[];
 for(let i=0;i<pairs.length;i+=2)result.push([...pairs[i],...(pairs[i+1]||['',''])]);
 return result;
}

/** Compact 2-column and detail report lines without duplicate lines. */
export function compactReportDetails(rows:string[][]):string[][]{
 const seen=new Set<string>();
 return rows.filter(row=>{
  if(!hasReportValue(row[0])||!hasReportValue(row[row.length-1]))return false;
  const key=row.map(x=>String(x).trim().toLocaleLowerCase('pt-BR')).join('|');
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
}
