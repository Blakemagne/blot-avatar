// Elliptical sections describe the felt and ribbon from the underside up.
import { prepare, type Body } from './body';
import { finishMesh } from './coat-surface';
import { D, project, type Mat3 } from './math';

type Ring = readonly [radius: number, height: number, curl: number, crease: number];
const sides = 64;
const brimRadius = 1.055;
const ribbon = '#17151b';

function point([radius,height,curl,crease]: Ring, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [radius*c, height + curl*(c*c-.3*s) - crease*Math.exp(-8*c*c), .85*radius*s];
}

function shell(rows: Ring[]) {
  const vertices: number[] = [], indices: number[] = [];
  for (const [j,row] of rows.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle = 2*Math.PI*i/sides;
      const l = point(row,angle-.001), r = point(row,angle+.001);
      const low = point(rows[Math.max(0,j-1)],angle), high = point(rows[Math.min(rows.length-1,j+1)],angle);
      const dx = r[0]-l[0], dy = r[1]-l[1], dz = r[2]-l[2];
      const x = high[0]-low[0], y = high[1]-low[1], z = high[2]-low[2];
      const nx = y*dz-z*dy, ny = z*dx-x*dz, nz = x*dy-y*dx;
      const len = Math.hypot(nx,ny,nz) || 1;
      vertices.push(...point(row,angle),nx/len,ny/len,nz/len);
      if (j+1 < rows.length) {
        const u = j*sides+i, v = j*sides+(i+1)%sides;
        indices.push(u,u+sides,v,u+sides,v+sides,v);
      }
    }
  }
  return finishMesh(vertices,indices,undefined,undefined,false);
}

function build() {
  return [
    shell([[.001,-.04,0,0],[.79,-.04,0,0],[1.03,-.04,.10,0],[brimRadius,-.018,.10,0],[1.045,.008,.10,0],[.86,.025,.045,0],[.69,.04,0,0]]),
    shell([[.715,.008,0,0],[.72,.05,0,0],[.687,.22,0,0],[.55,.57,0,.035],[.49,.675,0,.10],[.42,.70,0,.15],[.28,.665,0,.18],[.09,.55,0,.07],[.001,.49,0,0]]),
    shell([[.726,.035,0,0],[.73,.047,0,0],[.696,.235,0,0],[.688,.248,0,0]]),
  ];
}

let model: ReturnType<typeof build> | undefined;
const placements = new WeakMap<Body, number[]>();
export function fedoraParts(body: Body) {
  let axes = placements.get(body);
  if (!axes) {
    const host = body.wardrobeHost ?? body;
    const [left,bottom,right,top] = prepare(host).box;
    const mount = body.wardrobe?.mounts?.find(m => m.id === body.dotStyle?.extraMount);
    const seat = mount?.seat ?? body.wardrobe?.seats?.Fedora;
    const width = right-left, height = top-bottom;
    const scale = seat ? width*(seat.width/100)/(2*brimRadius) : Math.min(width/2,height*.59);
    const roll = (seat?.roll ?? -9)*Math.PI/180;
    const c = scale*Math.cos(roll), s = scale*Math.sin(roll);
    const x = left + width*(mount?.x ?? body.wardrobe?.seats?.Fedora?.x ?? 50)/100;
    let z = .035;
    if (seat) {
      let back = Infinity, front = -Infinity;
      for (const piece of host.pieces) for (const sphere of piece) {
        back = Math.min(back,sphere[2]-sphere[3]);
        front = Math.max(front,sphere[2]+sphere[3]);
      }
      z = back + (front-back)*seat.z/100;
    }
    axes = [c,s,0,-s,c,0,0,0,scale,x,seat ? bottom+height*seat.y/100 : top-.29*scale,z];
    placements.set(body,axes);
  }
  return { meshes:model ??= build(), axes };
}

// Signed distance in the head's coordinates, positive above the brim.
export function fedoraBrimPlane(body: Body): readonly [number,number,number,number] | undefined {
  if (body.dotStyle?.extra !== 'Fedora') return;
  const {axes:a} = fedoraParts(body);
  const length = Math.hypot(a[3],a[4]);
  const nx = a[3]/length, ny = a[4]/length;
  return [nx,ny,0,-nx*a[9]-ny*a[10]];
}

// Trace only the boundary of the visible triangles. This preserves the crown
// crease in the flat drawing without emitting hundreds of interior SVG edges.
function contours(indices: Uint32Array, screen: Float64Array) {
  const edges = new Map<number,Set<number>>();
  function edge(a: number, b: number) {
    if (edges.get(b)?.delete(a)) return;
    if (!edges.has(a)) edges.set(a,new Set());
    edges.get(a)!.add(b);
  }
  for (let i = 0; i < indices.length; i+=3) {
    const u = 2*indices[i], v = 2*indices[i+1], w = 2*indices[i+2];
    if ((screen[v]-screen[u])*(screen[w+1]-screen[u+1]) >= (screen[v+1]-screen[u+1])*(screen[w]-screen[u])) continue;
    edge(u,v); edge(v,w); edge(w,u);
  }
  const polys: Float64Array[] = [];
  for (const [start,adjacent] of edges) while (adjacent.size) {
    const path: number[] = [];
    let current = start;
    do {
      const next = edges.get(current)?.values().next().value;
      if (next === undefined) break;
      path.push(screen[current],screen[current+1]);
      edges.get(current)!.delete(next);
      current = next;
    } while (current !== start);
    if (path.length >= 6) polys.push(new Float64Array(path));
  }
  return polys;
}

export function fedoraLayers(body: Body, rotation: Mat3, dye: string) {
  const { meshes, axes:a } = fedoraParts(body);
  const [brim,crown,band] = meshes.map((mesh,index) => {
    const screen = new Float64Array(mesh.vertices.length/3);
    for (let i = 0; i < mesh.vertices.length; i+=6) {
      const lx = mesh.vertices[i], ly = mesh.vertices[i+1], lz = mesh.vertices[i+2];
      const x = a[0]*lx+a[3]*ly+a[9], y = a[1]*lx+a[4]*ly+a[10], z = a[8]*lz+a[11];
      if (body.wardrobeHost) project(rotation,x,y,z,screen,i/3);
      else {
        screen[i/3] = rotation[0]*x+rotation[1]*y+rotation[2]*z;
        screen[i/3+1] = -(rotation[3]*x+rotation[4]*y+rotation[5]*z);
      }
    }
    const id = ['fedora brim','fedora crown','fedora ribbon'][index];
    return { id, part:id, front:true, solid:true, fill:index === 2 ? ribbon : dye, polys:contours(mesh.indices,screen) };
  });
  // The underside hides the crown and ribbon when the brim turns over.
  const cameraX = body.wardrobeHost ? D*rotation[6]-a[9] : rotation[6];
  const cameraY = body.wardrobeHost ? D*rotation[7]-a[10] : rotation[7];
  return cameraX*a[3]+cameraY*a[4] < 0 ? [crown,band,brim] : [brim,crown,band];
}
