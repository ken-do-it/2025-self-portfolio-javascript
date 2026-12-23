import {crc32,deflateSync} from 'node:zlib';
import {writeFile} from 'node:fs/promises';
const word=(n:number)=>{const out=Buffer.alloc(4);out.writeUInt32BE(n);return out;};
function chunk(type:string,bytes:Buffer){
 const content=Buffer.concat([Buffer.from(type),bytes]);
 return Buffer.concat([word(bytes.length),content,word(crc32(content))]);
}
for(const n of [192,512]){
 const raw=Buffer.alloc(n*(3*n+1));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i+.5)*100/n,y=(j+.5)*100/n,d=Math.abs(x-50);
   const roof=d<36 && y>=27+d*.62-d*d*.009 && y<=34+d*.62-d*d*.009;
   const gate=(d>=17&&d<=24&&y>=41&&y<74)||(d<24&&y>=53&&y<=60)||(d<31&&y>=74&&y<=78);
   const sun=Math.hypot(x-69,y-23)<7;
   const color=roof||gate?0xfff7dc:sun?0xf48659:0x164c43;
   raw.writeUIntBE(color,j*(3*n+1)+1+i*3,3);
 }
 await writeFile('dist/icon-'+n+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(n),word(n),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
