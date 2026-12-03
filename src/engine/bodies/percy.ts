import type { Body, SurfaceWire } from '../body';
import { referenceHead, referenceFace, referenceFrames, referenceFrameMesh, referenceStubble, referenceBeardMesh } from './percy-original';
import { fedoraBrimPlane } from '../fedora';
import { deg } from '../math';
import { percyHair, percyHairSolids } from './percy-hair';

export const percyPortrait = {yaw:deg(13),pitch:deg(2),roll:deg(-2.5)};

const wearsFrames = (body: Body) => !body.dotStyle || body.dotStyle.glasses === 'None';

let wires: SurfaceWire[] | undefined;

function hairClip(body: Body): readonly [number,number,number,number] | undefined {
  const extra = body.dotStyle?.extra;
  if (extra === 'Fedora') return fedoraBrimPlane(body);
}

export const percy: Body = {
  id:'percy',fullSpin:true,
  pieces:referenceHead.pieces,outline:referenceHead,
  neutralAim:percyPortrait,
  wardrobe:{glasses:[],extras:['None','Headphones','Bow tie','Beanie','Hat','Fedora','Beret','Crown'],
    seats:{
      Fedora:{x:50,y:85,z:52,width:118,roll:-9},
      // His crown narrows and his forehead slopes back, so caps sit lower, wider and further back than a dot's
      // shell bounds suggest, to look as worn as they do on a dot (judged by scripts/hat-sheet.mjs).
      Beanie:{x:50,y:84,z:48,width:92,roll:0},
      Hat:{x:50,y:83,z:44,width:94,roll:0},
      Beret:{x:45,y:88,z:56,width:98,roll:12},
      Crown:{x:50,y:92,z:44,width:74,roll:0},
    }},
  surfaceDetails:{
    patchClip:hairClip, patches:percyHair, wires:()=>wires ??= [...referenceFrames,...referenceStubble],
    solids:body=>{
      const clipPlane = hairClip(body);
      const hair = percyHairSolids();
      return [...(clipPlane ? hair.map(part=>({...part,clipPlane})) : hair),
        referenceBeardMesh(),...(wearsFrames(body) ? [referenceFrameMesh()] : [])];
    },
  },
  paint:{ink:'#332f3c',stubble:'#625b70',hair:'#332f3c','hair tie':'#4e3d4a','crown hair':'#332f3c',
    'hair fibre':'#504959','hair sheen':'#635a6b','hair shadow':'#27232f',
    'tail fibre':'#474050','tail sheen':'#615868','chin shade':'#88809e'}, decals:referenceFace,
  eyes:{frontOnly:true,open:.12,cx:.008,x:.221,y:.09,offsetY:[.03,-.03],w:.078,h:.052,slideX:.023,slideY:.012},look:.57,
};
