// The body's outline for a pose.
//
// Seen through the camera a sphere is a disc (very nearly: the true outline is traced here, so that a point on
// the sphere's edge lands exactly on it), and the hull of spheres is the hull of their discs. So for each piece:
// trace each sphere's rim, take the convex hull, and emit one closed subpath. All pieces wind the same way, so
// one path with the default nonzero fill is their union.

import { prepare, type Body, type Solid } from './body';
import { D, project, rotation, type Mat3 } from './math';

const tables = new Map<number, Float64Array>();
function circle(k: number): Float64Array {
  let t = tables.get(k);
  if (!t) {
    t = new Float64Array(k * 2);
    for (let i = 0; i < k; i++) { t[i * 2] = Math.cos((i * 2 * Math.PI) / k); t[i * 2 + 1] = Math.sin((i * 2 * Math.PI) / k); }
    tables.set(k, t);
  }
  return t;
}

let pts = new Float64Array(1024);
let order = new Uint32Array(512);
let stack = new Uint32Array(1024);

/**
 * One convex polygon per piece, flat [x0, y0, x1, y1, ...] in screen units (x right, y down, 1 unit = half
 * the drawing box). `k` is how many points trace each sphere's rim.
 */
export function silhouette(body: Body | Solid, R: Mat3, k: number, depthScale = 1): Float64Array[] {
  const prep = prepare(('outline' in body && body.outline) || body);
  const ring = circle(k);
  const out: Float64Array[] = [];
  for (const pp of prep.pieces) {
    const total = pp.n * k;
    if (pts.length < total * 2) { pts = new Float64Array(total * 2); order = new Uint32Array(total); stack = new Uint32Array(total * 2); }
    for (let i = 0; i < pp.n; i++) {
      const o = i * 4, x = pp.s[o], y = pp.s[o + 1], z = pp.s[o + 2], r = pp.s[o + 3];
      if (depthScale !== 1) {
        // Trace the tangent circle in unscaled body coordinates, then project the stretched sphere.
        const dx = R[6] * D - x, dy = R[7] * D - y, dz = R[8] * D / (depthScale * depthScale) - z;
        const distance = Math.hypot(dx, dy, dz), nx = dx / distance, ny = dy / distance, nz = dz / distance;
        const span = Math.hypot(nx, nz);
        const ux = span ? nz / span : 1, uz = span ? -nx / span : 0;
        const offset = r * r / distance, radius = Math.sqrt(Math.max(0, r*r - offset*offset));
        for (let j = 0; j < k; j++) {
          const u = radius * ring[j*2], v = radius * ring[j*2+1];
          project(R, x + offset*nx + u*ux + v*ny*uz, y + offset*ny + v*(nz*ux-nx*uz),
            z + offset*nz + u*uz - v*ny*ux, pts, (i*k+j)*2);
        }
        continue;
      }
      // From the camera to the sphere's centre, then the cone of rays that graze the sphere.
      let ax = R[0] * x + R[1] * y + R[2] * z, ay = R[3] * x + R[4] * y + R[5] * z, az = R[6] * x + R[7] * y + R[8] * z - D;
      const len = Math.hypot(ax, ay, az);
      ax /= len; ay /= len; az /= len;
      const sb = r / len, cb = Math.sqrt(1 - sb * sb);
      // Two unit vectors across the cone's axis.
      let e1x = 1 - ax * ax, e1y = -ax * ay, e1z = -ax * az;
      const l1 = Math.hypot(e1x, e1y, e1z);
      e1x /= l1; e1y /= l1; e1z /= l1;
      const e2x = ay * e1z - az * e1y, e2y = az * e1x - ax * e1z, e2z = ax * e1y - ay * e1x;
      for (let j = 0; j < k; j++) {
        const c = ring[j * 2] * sb, s = ring[j * 2 + 1] * sb;
        const dx = cb * ax + c * e1x + s * e2x, dy = cb * ay + c * e1y + s * e2y, dz = cb * az + c * e1z + s * e2z;
        const t = -D / dz, at = (i * k + j) * 2;
        pts[at] = t * dx;
        pts[at + 1] = -t * dy;
      }
    }
    out.push(hull(total));
  }
  return out;
}

/** Fit a schematic ornament in its brim coordinates and then turn it with its wearer. */
export function fittedSilhouette(solid: Solid, rotation: Mat3, k: number, fit: readonly number[], perspective = false): Float64Array[] {
  const [sx,sy,sz,dx,dy,dz,roll] = fit;
  let R = rotation;
  if (roll) {
    const c=Math.cos(roll), s=Math.sin(roll);
    R=rotation.slice();
    for (let row=0; row<9; row+=3) {
      R[row]=c*rotation[row]+s*rotation[row+1];
      R[row+1]=-s*rotation[row]+c*rotation[row+1];
    }
  }
  const u = [R[0]*sx,R[1]*sy,R[2]*sz], v = [-R[3]*sx,-R[4]*sy,-R[5]*sz];
  const width = Math.hypot(...u);
  const skew = width ? (u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/width : 0;
  const height = Math.sqrt(Math.max(0,v[0]**2+v[1]**2+v[2]**2-skew**2));
  const ring = circle(k);
  return solid.pieces.map(piece => {
    const total = piece.length*k;
    if (pts.length < total*2) { pts = new Float64Array(total*2); order = new Uint32Array(total); stack = new Uint32Array(total*2); }
    let at = 0;
    for (const [x,y,z,r] of piece) {
      if (perspective) {
        // Invert the placement to find the circle of tangency on the original
        // sphere. Project it through the complete scaled, rolled mount.
        const vx = (D*R[6]-dx)/sx-x, vy = (D*R[7]-dy)/sy-y, vz = (D*R[8]-dz)/sz-z;
        const d = Math.hypot(vx,vy,vz), nx=vx/d, ny=vy/d, nz=vz/d;
        const span = Math.hypot(nx,nz), ex=span ? nz/span : 1, ez=span ? -nx/span : 0;
        const offset = r*r/d, radius=Math.sqrt(Math.max(0,r*r-offset*offset));
        for (let j=0; j<k; j++) {
          const a=radius*ring[2*j], b=radius*ring[2*j+1];
          project(R,dx+sx*(x+offset*nx+a*ex+b*ny*ez),
            dy+sy*(y+offset*ny+b*(nz*ex-nx*ez)),
            dz+sz*(z+offset*nz+a*ez-b*ny*ex),pts,at);
          at+=2;
        }
        continue;
      }
      const px = u[0]*x+u[1]*y+u[2]*z + R[0]*dx+R[1]*dy+R[2]*dz;
      const py = v[0]*x+v[1]*y+v[2]*z - R[3]*dx-R[4]*dy-R[5]*dz;
      for (let j=0; j<k; j++) {
        pts[at++] = px+r*width*ring[2*j];
        pts[at++] = py+r*(skew*ring[2*j]+height*ring[2*j+1]);
      }
    }
    return hull(total);
  });
}

/** Project a convex accessory already placed in body coordinates. */
export function projectedHull(points: Float64Array, R: Mat3, perspective: boolean) {
  const n=points.length/3;
  if (pts.length < n*2) { pts=new Float64Array(n*2); order=new Uint32Array(n); stack=new Uint32Array(n*2); }
  for (let i=0; i<n; i++) {
    const x=points[3*i], y=points[3*i+1], z=points[3*i+2];
    if (perspective) project(R,x,y,z,pts,2*i);
    else {
      pts[2*i]=R[0]*x+R[1]*y+R[2]*z;
      pts[2*i+1]=-(R[3]*x+R[4]*y+R[5]*z);
    }
  }
  return hull(n);
}

/** Convex hull (monotone chain) of the first `n` points in `pts`. */
function hull(n: number): Float64Array {
  for (let i = 0; i < n; i++) order[i] = i;
  const sorted = order.subarray(0, n).sort((a, b) => pts[a * 2] - pts[b * 2] || pts[a * 2 + 1] - pts[b * 2 + 1]);
  const cross = (o: number, a: number, b: number) => (pts[a * 2] - pts[o * 2]) * (pts[b * 2 + 1] - pts[o * 2 + 1]) - (pts[a * 2 + 1] - pts[o * 2 + 1]) * (pts[b * 2] - pts[o * 2]);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const p = sorted[i];
    while (m >= 2 && cross(stack[m - 2], stack[m - 1], p) <= 0) m--;
    stack[m++] = p;
  }
  const lower = m + 1;
  for (let i = n - 2; i >= 0; i--) {
    const p = sorted[i];
    while (m >= lower && cross(stack[m - 2], stack[m - 1], p) <= 0) m--;
    stack[m++] = p;
  }
  m--;
  const out = new Float64Array(m * 2);
  for (let i = 0; i < m; i++) { out[i * 2] = pts[stack[i] * 2]; out[i * 2 + 1] = pts[stack[i] * 2 + 1]; }
  return out;
}

/** Flat polygons as one SVG path, each a closed subpath. `scale` and `mid` map screen units to path units. */
export function toPath(polys: ArrayLike<number>[], scale: number, mid: number): string {
  let d = '';
  for (const p of polys) {
    if (p.length < 6) continue;
    for (let i = 0; i < p.length; i += 2) {
      d += (i === 0 ? 'M' : 'L') + Math.round((mid + p[i] * scale) * 100) / 100 + ' ' + Math.round((mid + p[i + 1] * scale) * 100) / 100;
    }
    d += 'Z';
  }
  return d;
}

const UPRIGHT: Mat3 = new Float64Array(9);
/**
 * The outline of what a body stands on (Body.stand), for a pose whose rotation is R: turned as R turns it about
 * the vertical (its yaw), never pitched or rolled.
 */
export function standOf(stand: Solid, R: Mat3, k: number): Float64Array[] {
  return silhouette(stand, rotation({ yaw: Math.atan2(-R[6], R[8]), pitch: 0, roll: 0 }, UPRIGHT), k);
}
