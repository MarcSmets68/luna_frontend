// 3D model of the Sikta 50, ported from Marc's S50M example (three r128).
/* eslint-disable */
// @ts-nocheck
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import type { SiktaLook, SiktaPart, SiktaScene } from "./scene-types";

const NEUTRAL = { c: "#9a8f7c", t: "t" };

export function createSiktaScene(view: HTMLElement, D: unknown, onPick: (part: SiktaPart) => void): SiktaScene {
  const R=new THREE.WebGLRenderer({antialias:true,alpha:true});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
  view.prepend(R.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,10,3000);
  // Studio: enkele zachte lichtvlakken die in het metaal weerspiegelen
  const st=new THREE.Scene();st.background=new THREE.Color(.075,.066,.06);
  const box=(x,y,z,w,h,i,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);st.add(m)};
  box(-9,3,5,3.2,13,9,'#fff3e2');box(9,2,3,1.6,13,12,'#ffe6c8');box(3,10,2,9,4,5,'#ffffff');box(2,-2,-10,6,9,4,'#ffdcb8');box(0,-10,3,8,5,.9,'#e8cdb4');box(-3,2,11,1.2,9,2.2,'#ffffff');
  const pm=new THREE.PMREMGenerator(R);sc.environment=pm.fromScene(st,.03).texture;
  const key=new THREE.DirectionalLight('#fff1de',.7);key.position.set(-200,260,240);sc.add(key);
  // Oppervlak: borstellijnen rond de cilinder, fijne korrel voor textuurlak
  const tex=(w,h,fn,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);fn(d.data,w,h);g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
  const brush=tex(512,512,(d,w,h)=>{for(let y=0;y<h;y++){let v=150+Math.random()*70;for(let x=0;x<w;x++){if(Math.random()<.03)v=150+Math.random()*90;const i=(y*w+x)*4;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}}},2,3);
  const grain=tex(256,256,(d)=>{for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=90+Math.random()*120;d[i+3]=255}},8,5);
  const dress=(m,l,lathe)=>{m.color.set(l.c).convertSRGBToLinear();const an=l.t==='m';m.metalness=an?1:0;m.roughness=an?.46:.72;m.roughnessMap=an&&lathe?brush:null;m.bumpMap=lathe?(an?brush:grain):null;m.bumpScale=an?.05:.16;const dark=m.color.r+m.color.g+m.color.b<.12;m.envMapIntensity=an?(dark?.5:1.2):.8;if(an&&dark)m.metalness=.85;m.needsUpdate=true};
  const mat=o=>new THREE.MeshStandardMaterial(Object.assign({side:THREE.DoubleSide},o));
  const un=(s,A)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer)};
  const mesh=(k,m)=>{const g=new THREE.BufferGeometry(),d=D[k];g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(un(d.p,Int16Array),v=>v/100),3));g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(un(d.n,Int8Array),v=>v/120),3));if(d.a){const a=un(d.a,Uint8Array),c=new Float32Array(a.length*3);a.forEach((v,i)=>c[i*3]=c[i*3+1]=c[i*3+2]=(v/255)**1.6);g.setAttribute('color',new THREE.BufferAttribute(c,3))}g.setIndex(new THREE.BufferAttribute(un(d.i,Uint16Array),1));return new THREE.Mesh(g,m)};
  // Draaiprofielen [straal, hoogte] exact uit het CAD-model, met vlakke normalen per segment
  const lathe=(pr,m,closed=1)=>{const g=new THREE.Group(),q=closed?pr.concat([pr[0]]):pr;for(let i=0;i+1<q.length;i++){const h=new THREE.LatheGeometry([q[i],q[i+1]].map(p=>new THREE.Vector2(p[0],p[1]+62.04)),128);g.add(new THREE.Mesh(h,m))}g.position.x=-11;return g};
  const M={coat:mat(),skirt:mat(),hinge:mat(),rozet:mat(),body:mat({vertexColors:true}),bodyR:mat()};
  const steel=mat({color:'#7d7975',metalness:1,roughness:.38});
  const root=new THREE.Group(),tip=new THREE.Group();sc.add(root);root.add(tip);
  const coat=lathe([[25,-57.54],[25,-137.54],[24.5,-137.54],[22.5,-113.04],[22.5,-98.54],[22.8,-98.24],[24,-98.24],[24,-97.24],[23.7,-97.24],[23,-96.39],[23,-89.39],[23.8,-88.54],[24,-88.54],[24,-57.54]],M.coat);
  const skirt=lathe([[22,-98.54],[22,-137.54],[21.6,-137.54],[14.5,-116.54],[18,-116.54],[18,-94.04],[19.3,-94.04],[20,-94.75],[20,-96.84],[19.3,-97.54],[19,-97.54],[19,-98.54]],M.skirt);
  const th=[[21.4,-88.54],[23,-88.54]];for(let y=-89.54;y>-98.6;y--){th.push([23,y]);if(y>-98.5)th.push([23.5,y-.5])}th.push([21.4,-98.54]);
  const ring=lathe(th,M.bodyR);
  const glass=mat({color:'#8f8577',roughness:.3,emissive:'#ffc98c',emissiveIntensity:.62});
  const hs=mesh('body',M.body);
  tip.add(coat,skirt,ring,hs,mesh('holder',mat({color:'#0b0a0a',roughness:.6})),mesh('lens',glass),mesh('led',mat({emissive:'#ffe0b0',emissiveIntensity:2})));
  const arm=mesh('hinge',M.hinge),roz=lathe([[25,-44],[25,-45],[5.1,-45],[5.1,-43],[17,-43],[17,-44]],M.rozet);
  // Opbouwrozet SMB-50: doosje en montagestuk volgens de bemate tekening
  const box50=lathe([[25,-20],[25,-45],[5.1,-45],[5.1,-43],[23,-43],[23,-20]],M.rozet);
  const plug=lathe([[22.75,-20],[22.75,-22],[21,-22],[21,-26.5],[22.75,-26.5],[22.75,-28],[19.5,-28],[19.5,-22],[14.75,-22],[14.75,-20]],steel);
  const smb=new THREE.Group();smb.add(box50,plug);
  for(const s of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(2,2,4,32),steel);c.rotation.x=Math.PI/2;c.position.set(-11,38.04,s*23.1);smb.add(c)}
  const inb=new THREE.Group();inb.add(roz,mesh('clip',steel));const nut=mesh('nut',steel);
  root.add(arm,inb,smb,nut,mesh('steel',steel),mesh('ring',steel));
  hs.userData.k=ring.userData.k='body';coat.userData.k='coat';skirt.userData.k='skirt';arm.userData.k=box50.userData.k=roz.userData.k='hinge';
  const glow=new THREE.PointLight('#ffc88a',1.6,75,1.6);glow.position.set(-11,-48,0);tip.add(glow);
  // Lichtbundel
  const len=230,bg=new THREE.CylinderGeometry(20,20+len*.23,len,96,1,true);bg.translate(-11,-len/2,0);
  const beam=new THREE.Mesh(bg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.8);float a=e*pow(h,1.7)*.55;gl_FragColor=vec4(vec3(1.,.8,.56)*a,a);}'}));
  tip.add(beam);
  const ctl=new OrbitControls(cam,R.domElement);ctl.enablePan=false;ctl.enableDamping=!matchMedia('(prefers-reduced-motion:reduce)').matches;ctl.dampingFactor=.08;ctl.minDistance=130;ctl.maxDistance=700;
  let tilted=true,mount='inb',dirty=1,goal=null,ang=Math.PI/6,frame=0;const need=()=>{dirty=30};ctl.addEventListener('change',need);
  const centre=()=>new THREE.Vector3(tilted?8:-11,-13,0);
  const VIEW=[[-.25,.12,1],[.75,-1.05,.62],[-.55,1.05,.8]];
  const go=(i,now)=>{const small=view.clientWidth<520,d=new THREE.Vector3(...VIEW[i]).normalize().multiplyScalar((i===1?300:392)*(small?1.22:1)).add(centre());goal={p:d,t:centre()};if(now){cam.position.copy(d);ctl.target.copy(goal.t);goal=null}need()};
  ctl.addEventListener('start',()=>goal=null);
  const paint=(S: SiktaLook)=>{mount=S.mount;const bl=S.body;dress(M.body,bl);dress(M.bodyR,bl);for(const m of[M.body,M.bodyR]){if(bl.brut){m.roughness=.3;m.envMapIntensity=1}if(bl.grey)m.envMapIntensity=.8}for(const k of ['coat','skirt','hinge']){const l=S[k];if(l)dress(M[k],l,k!=='hinge')}dress(M.rozet,S.hinge||NEUTRAL,1);inb.visible=S.mount==='inb';smb.visible=S.mount==='smb';coat.visible=!!S.coat;skirt.visible=!!S.skirt;beam.position.y=62.04-(coat.visible||skirt.visible?137:98);need()};
  const ray=new THREE.Raycaster();let dn;
  R.domElement.addEventListener('pointerdown',e=>dn=[e.clientX,e.clientY]);
  R.domElement.addEventListener('pointerup',e=>{if(!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>5)return;const b=R.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
    const h=ray.intersectObjects([coat,skirt,arm,hs,ring].concat(mount==='inb'?roz:mount==='smb'?box50:[]).filter(o=>o.visible),true)[0];if(!h)return;let o=h.object;while(o&&!o.userData.k)o=o.parent;if(o)onPick(o.userData.k)});
  let first=1;const size=new ResizeObserver(()=>{const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;R.setSize(w,h);cam.aspect=w/h;if(w<520)cam.setViewOffset(w,h,0,h*.05,w,h);else cam.clearViewOffset();cam.updateProjectionMatrix();if(first){first=0;go(1,1)}need();draw()});
  const draw=()=>{tip.rotation.z=ang;R.render(sc,cam)};
  size.observe(view);
  const loop=()=>{frame=requestAnimationFrame(loop);const to=tilted?Math.PI/6:0;if(Math.abs(to-ang)>.0005){ang=ctl.enableDamping?ang+(to-ang)*.12:to;dirty=30}
    if(goal){cam.position.lerp(goal.p,.12);ctl.target.lerp(goal.t,.12);if(cam.position.distanceTo(goal.p)<.4)goal=null;dirty=30}
    ctl.update();if(dirty>0){dirty--;draw()}};
  loop();
  return {
    paint,
    view: (i: number) => go(i, !ctl.enableDamping),
    setTilted: (value: boolean) => { tilted = value; need(); },
    dispose: () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      ctl.dispose();
      sc.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      brush.dispose();
      grain.dispose();
      sc.environment?.dispose();
      pm.dispose();
      R.dispose();
      R.forceContextLoss();
      R.domElement.remove();
    },
  };
}
