// Flat output uses the same centreline and radius as the round material wire.
// Clip against the head before stroking so a hidden hinge cannot draw a chord.
import { hiddenFrom, type Prep, type SurfaceWire } from './body';
import { cameraInBody, D, project, type Mat3 } from './math';

export function wirePolys(wire: SurfaceWire, head: Prep, rot: Mat3, scale:number): Float64Array[] {
  const camera=cameraInBody(rot), n=wire.points.length;
  const screen=new Float64Array(n*2), visible:boolean[]=[], widths:number[]=[];
  for(let i=0;i<n;i++) {
    const [x,y,z]=wire.points[i];
    visible.push(!hiddenFrom(head,camera,x,y,z));
    project(rot,x,y,z,screen,2*i);
    const radius = wire.radius + ((wire.tipRadius ?? wire.radius)-wire.radius)*i/(n-1);
    widths.push(radius*D/(D-rot[6]*x-rot[7]*y-rot[8]*z));
  }
  const whole=wire.closed && visible.every(Boolean);
  const gap=wire.closed?visible.indexOf(false):-1;
  const start=gap<0?0:gap;
  const polygons:Float64Array[]=[];
  let outer:number[]=[],inner:number[]=[];
  for(let k=0;k<=n;k++) {
    const i=(start+k)%n;
    if(k===n || !visible[i]) {
      if(outer.length>=4) {
        const reversed:number[]=[];
        for(let j=inner.length-2;j>=0;j-=2) reversed.push(inner[j],inner[j+1]);
        if(whole) polygons.push(Float64Array.from(outer),Float64Array.from(reversed));
        else polygons.push(Float64Array.from([...outer,...reversed]));
      }
      outer=[]; inner=[];
      continue;
    }
    const a=wire.closed?(i+n-1)%n:Math.max(0,i-1), b=wire.closed?(i+1)%n:Math.min(n-1,i+1);
    const dx=screen[2*b]-screen[2*a],dy=screen[2*b+1]-screen[2*a+1];
    const r=widths[i]/(Math.hypot(dx,dy)||1),x=screen[i*2],y=screen[i*2+1];
    outer.push((x-dy*r)*scale,(y+dx*r)*scale);
    inner.push((x+dy*r)*scale,(y-dx*r)*scale);
  }
  return polygons;
}

// Project the visible part of the lens inside its rim. The stripe is clipped in
// lens coordinates, so it slides across the glass as the head turns.
export function lensReflection(wire: SurfaceWire, head: Prep, rot: Mat3, scale: number) {
  const camera = cameraInBody(rot);
  const yaw = Math.atan2(camera[0], camera[2]);
  const distance = Math.hypot(yaw - .55, .7 * (camera[1] / D - .05));
  const t = Math.min(1, Math.max(0, (distance - .10) / .22));
  const opacity = .46 + .54 * t * t * (3 - 2*t);
  const centre = [0, 0, 0];
  for (const point of wire.points) for (let k=0; k<3; k++) centre[k] += point[k] / wire.points.length;
  type Vertex = { x:number; y:number; band:number };
  const lens: Vertex[] = [];
  const screen = new Float64Array(2);
  for (const point of wire.points) {
    const x = centre[0] + .945*(point[0]-centre[0]);
    const y = centre[1] + .92*(point[1]-centre[1]);
    const z = centre[2] + .945*(point[2]-centre[2]);
    if (hiddenFrom(head,camera,x,y,z)) continue;
    project(rot,x,y,z,screen,0);
    lens.push({x:screen[0]*scale, y:screen[1]*scale, band:(x-centre[0])+ .59*(y-centre[1])});
  }
  const clip = (vertices:Vertex[], edge:number, sign:number) => {
    const kept:Vertex[] = [];
    for (let i=0; i<vertices.length; i++) {
      const a=vertices[i], b=vertices[(i+1)%vertices.length];
      const inside=(a.band-edge)*sign>=0;
      if (inside) kept.push(a);
      if (inside === ((b.band-edge)*sign>=0)) continue;
      const f=(edge-a.band)/(b.band-a.band);
      kept.push({x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),band:edge});
    }
    return kept;
  };
  const band=.15*Math.sin(yaw*1.8)-.025;
  const stripe=clip(clip(lens,band-.027,1),band+.027,-1);
  return [['glass',lens,opacity,'214,222,235'],['reflection',stripe,.12+.72*opacity,'255,255,255']] as const;
}
