type Position={latitude?:number;longitude?:number};
export function distance(a:Position,b:Position){
 if(a.latitude===undefined||b.latitude===undefined||a.longitude===undefined||b.longitude===undefined)return Infinity;
 const rad=Math.PI/180;
 return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin((b.latitude-a.latitude)*rad/2)**2+
   Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2)));
}
