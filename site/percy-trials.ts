import { percyPieces } from '../src/engine/bodies/percy-head';
import { wireSolid } from '../src/engine/bodies/percy-wires';
import { percyFrames, percyFrameSolids } from '../src/engine/bodies/percy-glasses';
import { beardSolid, beardStrands } from '../src/engine/bodies/percy-stubble';
import type { Body, Decal, SurfaceWire, Piece, Sphere } from '../src/engine/body';

function ink(id: string, x: number, y: number, contours: number[][]): Decal {
  return {id,at:[x-.105,y],paint:'ink',shape:'circle',w:1,h:1,contours};
}
// Round the corners of hand-drawn marks without changing the eye or lens outlines.
function soft(points: number[]) {
  const curve: number[] = [];
  for (let i=0; i<points.length; i+=2) {
    const j=(i+2)%points.length;
    for (const f of [.2,.8]) curve.push(points[i]*(1-f)+points[j]*f,points[i+1]*(1-f)+points[j+1]*f);
  }
  return curve;
}
const marks: Decal[] = [
  ink('raised brow',-.115,.35,[soft([-.153,.010,-.103,.035,-.028,.037,.055,.020,.145,-.008,.147,-.036,.118,-.038,.047,-.013,-.026,.008,-.099,.011,-.149,-.012])]),
  {...ink('brow crease',.077,.307,[soft([-.016,-.012,-.002,-.009,.016,.027,.021,.016,.012,-.009,-.002,-.023])]),paint:'stubble'},
  ink('level brow',.389,.282,[soft([-.123,-.009,-.079,.010,.016,.025,.095,.022,.126,.006,.123,-.013,.079,.000,-.013,.004,-.099,-.010,-.124,-.022])]),
  {...ink('chin fold',.125,-.555,[soft([-.187,.017,-.148,-.002,-.077,-.013,.019,-.012,.113,.004,.169,.028,.177,.052,.183,.027,.154,-.005,.093,-.023,.012,-.039,-.082,-.039,-.156,-.027,-.193,-.007])]),paint:'chin shade'},
  {...ink('nose',.143,-.032,[soft([-.024,.002,-.008,.014,.015,.016,.023,.002,.007,-.006,-.014,-.008])]),paint:'stubble'},
  ink('frown',.107,-.173,[soft([-.095,-.018,-.059,.014,.012,.026,.069,.014,.104,-.02,.087,-.037,.049,-.012,-.006,-.007,-.067,-.025])]),
];
// A cupped outer ear with an attached lobe and an inner ridge. Both ears
// sit behind the temples of the glasses and turn with the skull.
export const earPieces: Piece[] = [-1,1].flatMap(side => {
  const bead=(x:number,y:number,z:number,r:number):Sphere=>[side*x,y,z,r];
  const rim=[
    bead(.708,.107,.094,.040),bead(.739,.128,.060,.043),
    bead(.768,.105,.011,.044),bead(.777,.042,-.015,.044),
    bead(.766,-.032,-.002,.040),bead(.746,-.078,.043,.044),
    bead(.723,-.066,.076,.040),
  ];
  return [
    [bead(.675,.057,.032,.079),bead(.697,-.039,.037,.063)],
    ...rim.slice(1).map((p,i)=>[rim[i],p]),
    [bead(.746,.065,.071,.020),bead(.767,.041,.044,.021),bead(.761,-.010,.044,.014)],
  ];
});

// The crease follows the inside edge of the antihelix. Its outer end
// disappears into the lobe, including in the profile view.
export const earCreases: SurfaceWire[] = [-1,1].map(side=>({
  id:side<0?'right ear fold':'left ear fold',eyewear:false,paint:'chin shade',
  radius:.005,tipRadius:.001,points:[
    [.760,.067,.070],[.775,.056,.060],[.784,.042,.047],
    [.783,.031,.039],[.779,.017,.034],[.775,.002,.036],
  ].map(([x,y,z])=>[side*x,y,z]),
}));
let earInk: ReturnType<typeof wireSolid> | undefined;
export const earCreaseMesh=()=>earInk ??= wireSolid(earCreases,[136,128,158],'chin shade');


export function previousFace(source: Body): Body {
  const base = {...source,pieces:percyPieces,outline:undefined,decals:marks};
  const details = source.surfaceDetails!;
  base.surfaceDetails = {...details,
    wires:()=>[...percyFrames(),...beardStrands(base)],
    solids:wearer=>[...details.solids(wearer).filter(p=>p.paintKey!=='stubble' && p.paintKey!=='ink'),
      beardSolid(base),...percyFrameSolids()],
  };
  return base;
}
