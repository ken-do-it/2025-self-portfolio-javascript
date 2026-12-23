import type {CultureEvent} from './events.ts';
export function point(e:CultureEvent) {
  if(e.longitude===undefined || e.latitude===undefined) return;
  const x=(e.longitude-126.74)*1500, y=(37.73-e.latitude)*1890;
  if(x>=0 && x<=700 && y>=0 && y<=620) return {x,y};
}
export function cluster(items: CultureEvent[], span:number) {
  const groups: {x:number; y:number; events:CultureEvent[]}[]=[];
  for (const e of items) {
    const p=point(e);
    if (!p) continue;
    const group=groups.find(g=>Math.hypot(g.x-p.x,g.y-p.y)<span*0.105);
    if(group) group.events.push(e);
    else groups.push({...p,events:[e]});
  }
  return groups;
}
