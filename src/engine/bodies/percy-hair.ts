// Open strips laid across a parted scalp and a tapered ponytail. All coordinates
// are body-local, so the grain follows the locks through a turn or a roll.
import type { SurfacePatch } from '../body';
import { headRadius } from './percy-head';
import { finishMesh } from '../coat-surface';
import type { DotSolid } from '../dot-features';

type Point = readonly [number, number, number];
const { PI, sin, cos, exp } = Math;
type Surface = (u: number, v: number) => Point;

const dot = (a: Point,b: Point) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a: Point,b: Point): Point => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = (p: Point): Point => {
  const len = Math.hypot(...p) || 1;
  return [p[0]/len,p[1]/len,p[2]/len];
};
const minus = (a: Point,b: Point): Point => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const part = unit([-.11,.98,.18]);
const gather = unit([-.72,.025,-.69]);
const axis = unit(minus(part,gather));
const basisX = unit(cross(axis,[0,1,0])), basisY = cross(axis,basisX);

// Each lock lies in a plane passing through the part and the gathering point.
// The angle of that plane supplies a seam-free coordinate for the strand dye.
function lockAngle(direction: Point) {
  const p=minus(direction,gather);
  return Math.atan2(dot(p,basisY),dot(p,basisX));
}
function scalpComb(point: Point): Point {
  const direction=unit(point);
  return unit(cross(cross(axis,minus(direction,gather)),direction));
}

// Front hairline traced at the portrait pose, in scalp longitude and latitude.
// Continue around the ears and nape so the same edge holds up in profile.
const fringe = [
  [-PI,-1.13],[-2.35,-.92],[-1.72,-.36],[-1.49,.043],[-1.42,.15],[-1.37,.105],[-1.31,.225],
  [-1.22,.30],[-1.12,.44],[-1.03,.61],[-.94,.74],[-.85,.86],
  [-.77,.99],[-.68,1.10],[-.59,1.26],[-.54,1.36],[-.32,1.31],
  [-.14,1.27],[.14,1.24],[.37,1.19],[.44,1.07],[.51,.96],
  [.58,.84],[.66,.73],[.75,.61],[.87,.44],[.92,.20],[1.06,.06],
  [1.43,-.02],[1.86,-.33],[2.45,-.86],[PI,-1.13],
];
function hairline(a: number) {
  const x=Math.atan2(sin(a),cos(a));
  const i=Math.max(0,fringe.findIndex((p,j)=>j>0 && x<=p[0])-1);
  const left=fringe[i], right=fringe[i+1], span=right[0]-left[0];
  const slope=(j:number)=>{
    if (j===0 || j===fringe.length-1) return 0;
    const [x,y]=fringe[j], before=fringe[j-1], after=fringe[j+1];
    const l=(y-before[1])/(x-before[0]), r=(after[1]-y)/(after[0]-x);
    return l*r>0 ? 2*l*r/(l+r) : 0;
  };
  const t=(x-left[0])/span, u=1-t;
  return u*u*((1+2*t)*left[1]+t*span*slope(i))
    + t*t*((1+2*u)*right[1]-u*span*slope(i+1));
}

function scalp(a: number, height: number): Point {
  const angle=Math.atan2(sin(a),cos(a)), edge=hairline(a);
  const lat = edge + (PI / 2 - edge) * height;
  const volume = .014 + .034*sin(PI*height/2) + .025*cos(lat)*exp(-((angle+.46)**2)/.38)*sin(PI*height);
  const x = cos(lat)*sin(a);
  // Lift the swept bank on one side of the part and tuck its inside edge.
  const crest = .036*exp(-((x+.22)**2)/.015) - .030*exp(-((x+.045)**2)/.003);
  const direction: Point=[x,sin(lat),cos(lat)*cos(a)];
  const proximity = Math.max(0,1-dot(direction,gather));
  const funnel = .153*exp(-proximity/.033);
  const lock=lockAngle(direction);
  const groove = (.006*cos(14*lock+.55*sin(5*lock))+.002*cos(27*lock))*sin(PI*height)*Math.min(1,proximity/.012);
  const radius = headRadius(a,lat)+volume+crest*height**2+funnel+groove;
  return [radius*cos(lat)*sin(a),radius*sin(lat),radius*cos(lat)*cos(a)];
}

let nape: Point | undefined;
const tieAt = .091, tieHalf = .018;

// Lateral offsets at equally spaced stations below the tie. The middle
// hangs beside the jaw and the last three stations form the turned-out tip.
const fall = [0.0013, 0.0054, 0.015, 0.0266, 0.0276, 0.027, 0.0337, 0.0413, 0.044, 0.0242, -0.0142, -0.0758, -0.194];
function centreline(t: number): Point {
  if (!nape) {
    const a=Math.atan2(gather[0],gather[2]), edge=hairline(a);
    nape=scalp(a,(Math.asin(gather[1])-edge)/(PI/2-edge));
  }
  const reach=.245*(1-exp(-t/.090))-.144;
  // Below the elastic the weight falls almost vertically. The lower
  // bundle bends back towards the jaw before the free tip hooks out.
  const end=fall.length-1, station=t*end;
  const i=Math.max(0,Math.min(end-1,Math.floor(station))), f=station-i;
  const x=fall[i], next=fall[i+1];
  const m=i===0 ? next-x : (next-fall[i-1])/2;
  const n=i+1===end ? next-x : (fall[i+2]-x)/2;
  const offset=(1-f)**2*((1+2*f)*x+f*m)+f*f*((3-2*f)*next+(f-1)*n);
  return [nape[0]+gather[0]*reach+offset,
    nape[1]+gather[1]*reach-1.329*t*t/(t+.16)-.086*t**3,
    nape[2]+gather[2]*reach+.13*t+.045*t*t];
}
const tailComb = (t: number) => unit(minus(centreline(t+.0001),centreline(t-.0001)));

function tail(a: number, t: number, offset=0): Point {
  const centre=centreline(t), tangent=tailComb(t);
  const u=unit(cross([0,0,1],tangent)), v=cross(tangent,u);
  // A shallow waist seats the elastic. Loose hair blooms below it.
  const waist=.029*exp(-((t-tieAt)**2)/.002);
  const radius=(.085+.082*sin(PI*t)+.041*exp(-((t/.077)**2))-waist)*(1-t**4.1)+offset;
  // Sections loosen below the tie and curve into separate locks near the tip.
  const flow=a-.52*sin(PI*t);
  const lock=1+.055*sin(PI*t)*cos(7*flow)+.025*t*cos(13*flow);
  const side=radius*lock*cos(a), depth=.94*radius*lock*sin(a);
  return [centre[0]+side*u[0]+depth*v[0],centre[1]+side*u[1]+depth*v[1],centre[2]+side*u[2]+depth*v[2]];
}

// One small lock curls away from the gathered point below the jaw.
function looseEnd(a: number, t: number): Point {
  const u = .64+.27*t;
  const [x,y,z] = tail(Math.PI,u);
  const width = .031*(1-t*t);
  return [x+.022-.028*sin(PI*t)-.080*t*t+width*cos(a), y, z+.036+width*sin(a)];
}

// Separate tapered locks leave a sliver of forehead between the tip and
// the main hairline. A flattened tube keeps its width when seen from the side.
function taperedLock(guide:(t:number)=>Point, normal:(p:Point)=>Point, width:number): Surface {
  return (a,t)=>{
    const p=guide(t), tangent=unit(minus(guide(t+.0001),guide(t-.0001)));
    const side=unit(cross(normal(p),tangent)), up=cross(tangent,side);
    const r=width*(1-t*t)*(.7+.65*sin(PI*t));
    const w=r*cos(a), h=r*.48*sin(a);
    return [p[0]+w*side[0]+h*up[0],p[1]+w*side[1]+h*up[1],p[2]+w*side[2]+h*up[2]];
  };
}
function templeWisp(side:number): Surface {
  return taperedLock(t=>{
    const a=side<0 ? -.65-.18*t : .50+.18*t;
    const lat=side<0 ? 1.18-.55*t-.066*sin(PI*t) : 1.02-.49*t-.107*sin(PI*t);
    const r=headRadius(a,lat)+.022+.010*sin(PI*t);
    return [r*cos(lat)*sin(a),r*sin(lat),r*cos(lat)*cos(a)];
  },unit,side<0 ? .031 : .026);
}
// The short return at the viewer-left temple slips behind the frame arm.
const sideburn=taperedLock(t=>{
  const a=-1.26-.18*t+.024*sin(PI*t), lat=.34-.41*t;
  const r=headRadius(a,lat)+.021+.009*sin(PI*t);
  return [r*cos(lat)*sin(a),r*sin(lat),r*cos(lat)*cos(a)];
},unit,.026);
const crownCurl=taperedLock(t=>{
  const u=1-t;
  return [-.13*u**3-.63*u*u*t-.96*u*t*t-.36*t**3,
      .727*u**3+2.55*u*u*t+2.48*u*t*t+.786*t**3,
      .16*u*u+.22*u*t+.078*t*t];
},unit,.023);
// One outer section slips out of the elastic's bundle, bows away from
// the upper tail, then rejoins it. Its small gap is visible on a turn.
const outerTailLock=taperedLock(t=>{
  const at=.12+.55*t;
  const lift=.049*sin(PI*t)**2-.009;
  return tail(PI-.25+.42*t,at,lift);
},p=>unit([p[0],0,p[2]]),.017);
const temples = [templeWisp(-1),templeWisp(1)];
const looseLocks=[crownCurl,...temples,sideburn];

function tie(a: number, v: number): Point {
  return tail(a,tieAt+tieHalf*(2*v-1),.016+.008*sin(PI*v));
}

let hair: SurfacePatch[] | undefined;
export function percyHair(): readonly SurfacePatch[] {
  if (hair) return hair;
  const patches: SurfacePatch[] = [];
  // The rest of the renderer uses paths. Each strip has two edges and can
  // be clipped to the visible runs of quads without any interior seams.
  function strip(paint: string, n: number, sample: Surface, behind = false) {
    const points = new Float64Array(6*(n+1));
    for (let i=0; i<=n; i++) {
      points.set(sample(i/n,0), i*6);
      points.set(sample(i/n,1), i*6+3);
    }
    const patch: SurfacePatch = {paint,points,...(behind ? {seatNormal:gather} : {})};
    patches.push(patch);
    return patch;
  }
  for (let row=0; row<12; row++) {
    strip('crown hair',72,(u,v)=>scalp(2*PI*u,(row+v)/12));
  }
  // Turn the cut edge under to meet the skin, particularly at the temples.
  strip('crown hair',72,(u,v)=>hem(2*PI*u,v)).occludeEdge=true;
  // The vector renderer traces the same family of circular arcs on the scalp.
  const mid: Point=[(part[0]+gather[0])/2,(part[1]+gather[1])/2,(part[2]+gather[2])/2];
  const half=Math.hypot(...minus(part,gather))/2;
  function strand(angle: number,t: number) {
    const c=cos(angle),s=sin(angle);
    const side: Point=[basisX[0]*c+basisY[0]*s,basisX[1]*c+basisY[1]*s,basisX[2]*c+basisY[2]*s];
    const b=dot(mid,side), start=Math.atan2(b,half), theta=start+(PI-2*start)*t;
    const radius=Math.hypot(half,b), length=radius*cos(theta), offset=radius*sin(theta)-b;
    const p=unit([mid[0]+axis[0]*length+side[0]*offset,mid[1]+axis[1]*length+side[1]*offset,mid[2]+axis[2]*length+side[2]*offset]);
    const a=Math.atan2(p[0],p[2]), edge=hairline(a);
    return {a,h:(Math.asin(Math.max(-1,Math.min(1,p[1])))-edge)/(PI/2-edge)};
  }
  for (let i=0;i<98;i++) {
    const angle=i*2*PI/98;
    const ink=i%7===0 ? 'hair sheen' : i%3===0 ? 'hair shadow' : 'hair fibre';
    let start=-1;
    for (let j=0;j<=42;j++) {
      const visible=j<42 && strand(angle,(j+.5)/42).h>0;
      if (visible && start<0) start=j;
      if (visible || start<0) continue;
      const from=start, count=j-start;
      strip(ink,count,(u,v)=>{
        const t=(from+u*count)/42;
        const {a,h}=strand(angle+(v-.5)*.020*sin(PI*u),t);
        return scalp(a,Math.max(0,h));
      });
      start=-1;
    }
  }
  // Tail axis points down. Increasing azimuth then increasing length gives
  // an outward winding, the same as increasing azimuth and height on the cap.
  for (let row=0; row<18; row++) {
    strip('hair',36,(u,v)=>tail(2*PI*u,tieAt+(1-tieAt)*(row+v)/18),true);
    strip('hair',20,(u,v)=>looseEnd(2*PI*u,(row+v)/18),true);
  }
  for (let i=0; i<34; i++) {
    strip(i%4===0 ? 'tail sheen' : 'tail fibre',22,(u,v)=>{
      const t = tieAt + (.985-tieAt)*u;
      const a = 2*PI*i/34 + .62*sin(PI*t) - (v-.5)*.09*sin(PI*u);
      return tail(a,t);
    },true);
  }
  for (const lock of looseLocks) for (let row=0;row<18;row++) {
    strip('crown hair',16,(u,v)=>lock(2*PI*u,(row+v)/18)).occludeEdge=true;
  }
  for (let row=0;row<24;row++) {
    strip('tail fibre',16,(u,v)=>outerTailLock(2*PI*u,(row+v)/24),true);
  }
  strip('hair tie',36,(u,v)=>tie(2*PI*u,v),true);
  return hair = patches;
}

function hem(a: number, v: number): Point {
  const [x,y,z] = scalp(a,0);
  const r = .961+.039*v;
  return [x*r,y*r,z*r];
}

// The material renderer uses the same surface as the flat silhouette. Its
// strand coordinate stays fixed in the mesh, including at the rear seam.
function groomedMesh(surface: Surface, fibre: (a: number, t: number, pos: Point)=>number, rows: number,
  comb?: (point: Point)=>Point, skipBand=false, cols=96) {
  const verts: number[] = [], indices: number[] = [], grain: number[] = [];
  const surfaceComb = comb ? new Float32Array(3*(rows+1)*(cols+1)) : undefined;
  for (let row=0; row<=rows; row++) for (let col=0; col<=cols; col++) {
    const a = 2*PI*col/cols, t = row/rows;
    const pos = surface(a,t), u = Math.max(.0001,Math.min(.9999,t));
    const l = surface(a-.0001,u), r = surface(a+.0001,u);
    const b = surface(a,u-.0001), h = surface(a,u+.0001);
    const dx=r[0]-l[0], dy=r[1]-l[1], dz=r[2]-l[2];
    const ex=h[0]-b[0], ey=h[1]-b[1], ez=h[2]-b[2];
    const nx=dy*ez-dz*ey, ny=dz*ex-dx*ez, nz=dx*ey-dy*ex;
    const len=Math.hypot(nx,ny,nz) || 1;
    verts.push(...pos,nx/len,ny/len,nz/len);
    if (comb && surfaceComb) surfaceComb.set(comb(pos),3*(row*(cols+1)+col));
    const phase=fibre(a,t,pos);
    grain.push(cos(phase),sin(phase));
    if (col<cols && row<rows) {
      const i=row*(cols+1)+col;
      indices.push(i,i+1,i+cols+1,i+1,i+cols+2,i+cols+1);
    }
  }
  const skip = skipBand ? (i: number)=>Math.abs(Math.floor(i/(cols*6))/rows-tieAt)<tieHalf+.026 : undefined;
  const mesh=finishMesh(verts,indices,skip,undefined,!!comb);
  const tangents=new Float32Array(mesh.roots.length/8*3);
  if (comb) for (let i=0;i<mesh.roots.length;i+=8) {
    tangents.set(comb([mesh.roots[i],mesh.roots[i+1],mesh.roots[i+2]]),3*i/8);
  }
  return {...mesh,grain:Float32Array.from(grain),tangents,surfaceComb};
}

let solids: DotSolid[] | undefined;
export function percyHairSolids(): readonly DotSolid[] {
  if (solids) return solids;
  const axes = [1,0,0,0,1,0,0,0,1,0,0,0];
  const flow = (_a: number,_t: number,p: Point) => lockAngle(unit(p));
  const cap: DotSolid = {underHeadwear:true,mesh:groomedMesh(scalp,flow,42,scalpComb),axes,tint:[51,47,60],paintKey:'hair',finish:'hair'};
  const edge = {...cap,mesh:groomedMesh(hem,flow,1)};
  // Find the closest point on the guide once per rooted fibre. Its tangent
  // keeps the strands along the ponytail as the gathered section turns down.
  const guide=Array.from({length:65},(_,i)=>({p:centreline(i/64),t:tailComb(i/64)}));
  const combTail = (p: Point) => {
    let best=Infinity, nearest=0;
    for (let i=0;i<guide.length;i++) {
      const q=guide[i].p, dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2];
      const d=dx*dx+dy*dy+dz*dz;
      if (d<best) {best=d;nearest=i;}
    }
    return guide[nearest].t;
  };
  const pony = {...cap,underHeadwear:false,mesh:groomedMesh(tail,(a,t)=>a-.52*sin(PI*t),56,combTail,true)};
  const band: DotSolid = {mesh:groomedMesh(tie,()=>0,8),axes,tint:[78,61,74],paintKey:'hair tie',finish:'wire'};
  const lock = {...pony,mesh:groomedMesh(looseEnd,a=>a,16,combTail)};
  const wisps=[...looseLocks,outerTailLock].map(surface=>({...cap,underHeadwear:temples.includes(surface) ? 'temple' as const : surface!==outerTailLock,mesh:groomedMesh(surface,a=>a,22,undefined,false,16)}));
  return solids = [cap,edge,pony,lock,band,...wisps];
}
