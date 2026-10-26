/** Repair UTF-8 sequences mistakenly decoded as Windows-1252/Latin-1.
 * Works on individual sequences so already-correct Portuguese in the same text
 * is preserved. Does not guess characters lost as U+FFFD (replacement character).
 */
const windowsBytes=new Map<number,number>();
const windowsDecoder=new TextDecoder('windows-1252');
for(let byte=0;byte<256;byte++)windowsBytes.set(windowsDecoder.decode(new Uint8Array([byte])).charCodeAt(0),byte);
const byteOf=(char:string)=>windowsBytes.get(char.codePointAt(0)!)??(char.codePointAt(0)!<=255?char.codePointAt(0)!:-1);
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
export function repairTextEncoding(value:string):string {
 let text=value;
 for(let pass=0;pass<4;pass++){
  const chars=Array.from(text);let next='';
  for(let i=0;i<chars.length;i++){
   const lead=byteOf(chars[i]);
   const count=lead>=0xc2&&lead<=0xdf?2:lead>=0xe0&&lead<=0xef?3:lead>=0xf0&&lead<=0xf4?4:0;
   const sequence=count?chars.slice(i,i+count).map(byteOf):[];
   if(count&&sequence.length===count&&sequence.slice(1).every(byte=>byte>=0x80&&byte<=0xbf)){
    try{next+=utf8Decoder.decode(new Uint8Array(sequence));i+=count-1;continue;}catch{/* Invalid UTF-8 is left intact. */}
   }
   next+=chars[i];
  }
  if(next===text)break;
  text=next;
 }
 return text;
}
