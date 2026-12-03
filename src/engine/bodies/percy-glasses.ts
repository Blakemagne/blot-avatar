import { headRadius } from './percy-head';
import type { SurfaceWire } from '../body';

type Point = readonly [number,number,number];
export function bridge(a:Point,b:Point,c:Point,d:Point): SurfaceWire {
  const points: Point[]=[];
  for(let i=0;i<=24;i++) {
    const t=i/24,s=1-t;
    const at=(k:number)=>s**3*a[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k];
    points.push([at(0),at(1),at(2)]);
  }
  return {id:'bridge',radius:.0085,points};
}

export function temple(side:number,hinge:Point): Point[] {
  const from=Math.atan2(hinge[0],hinge[2]), to=side*1.86;
  const start=Math.hypot(...hinge);
  const clearance=start-headRadius(from,Math.asin(hinge[1]/start));
  const points:Point[]=[];
  for(let i=0;i<=40;i++) {
    const t=i/40,angle=from+(to-from)*t;
    const y=hinge[1]+(.048-hinge[1])*t*t;
    // Let the stand-off at the hinge fade along the arm. Its tip passes
    // under the hair, just outside the skull on either side.
    const offset=.007+(clearance-.007)*(1-t)**4;
    let r=start;
    for(let j=0;j<4;j++) r=headRadius(angle,Math.asin(y/r))+offset;
    const width=Math.sqrt(r*r-y*y);
    points.push(i ? [width*Math.sin(angle),y,width*Math.cos(angle)] : hinge);
  }
  return points;
}
