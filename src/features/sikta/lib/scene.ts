// 3D scene of all Sikta models, ported from the "Sikta configurator" design (three r128).
/* eslint-disable */
// @ts-nocheck
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { SIKTA_MODELS, isOpbouw, isTilt } from "./models";
import type { SiktaLook, SiktaPart, SiktaScene } from "./scene-types";

const NEUTRAL = { c: "#9a8f7c", t: "t" };

export function createSiktaScene(view: HTMLElement, D: unknown, onPick: (part: SiktaPart) => void): SiktaScene {
  const R=new THREE.WebGLRenderer({antialias:true,alpha:true});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
  view.prepend(R.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,10,4000);
  // Studio: enkele zachte lichtvlakken die in het metaal weerspiegelen
  const st=new THREE.Scene();st.background=new THREE.Color(.075,.066,.06);
  const box=(x,y,z,w,h,i,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);st.add(m)};
  box(-9,3,5,3.2,13,9,'#fff3e2');box(9,2,3,1.6,13,12,'#ffe6c8');box(3,10,2,9,4,5,'#ffffff');box(2,-2,-10,6,9,4,'#ffdcb8');box(0,-10,3,8,5,.9,'#e8cdb4');box(-3,2,11,1.2,9,2.2,'#ffffff');
  const pm=new THREE.PMREMGenerator(R);sc.environment=pm.fromScene(st,.03).texture;
  const key=new THREE.DirectionalLight('#fff1de',.7);key.position.set(-200,260,240);sc.add(key);
  // Oppervlak: borstellijnen rond de cilinder, fijne korrel voor lak
  const tex=(w,h,fn,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h);fn(d.data,w,h);g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
  const brush=tex(512,512,(d,w,h)=>{for(let y=0;y<h;y++){let v=150+Math.random()*70;for(let x=0;x<w;x++){if(Math.random()<.03)v=150+Math.random()*90;const i=(y*w+x)*4;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}}},2,3);
  const grain=tex(256,256,(d)=>{for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=90+Math.random()*120;d[i+3]=255}},8,5);
  const dress=(m,l,lathe)=>{m.color.set(l.c).convertSRGBToLinear();const an=l.t==='m';m.metalness=an?1:0;m.roughness=an?.46:.72;m.roughnessMap=an&&lathe?brush:null;m.bumpMap=lathe?(an?brush:grain):null;m.bumpScale=an?.05:.16;const dark=m.color.r+m.color.g+m.color.b<.12;m.envMapIntensity=an?(dark?.5:1.2):.8;if(an&&dark)m.metalness=.85;if(l.brut){m.roughness=lathe?.5:.36;m.envMapIntensity=.85;m.bumpScale=.3}if(l.grey)m.envMapIntensity=.8;m.needsUpdate=true};
  const mat=o=>new THREE.MeshStandardMaterial(Object.assign({side:THREE.DoubleSide},o));
  const un=(s,A)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new A(u.buffer)};
  const geo={},mesh=(k,m)=>{if(!geo[k]){const g=geo[k]=new THREE.BufferGeometry(),d=D[k];g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(un(d.p,Int16Array),v=>v/100),3));g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(un(d.n,Int8Array),v=>v/120),3));if(d.a){const a=un(d.a,Uint8Array),c=new Float32Array(a.length*3);a.forEach((v,i)=>c[i*3]=c[i*3+1]=c[i*3+2]=(v/255)**1.6);g.setAttribute('color',new THREE.BufferAttribute(c,3))}g.setIndex(new THREE.BufferAttribute(un(d.i,Uint16Array),1))}return new THREE.Mesh(geo[k],m)};
  // Draaiprofielen [straal, hoogte] uit het CAD-model, met vlakke normalen per segment
  const lathe=(pr,m,x=0,dy=0)=>{const g=new THREE.Group(),q=pr.concat([pr[0]]);for(let i=0;i+1<q.length;i++){if(q[i][0]===0&&q[i+1][0]===0)continue;g.add(new THREE.Mesh(new THREE.LatheGeometry([q[i],q[i+1]].map(p=>new THREE.Vector2(p[0],p[1]+dy)),128),m))}g.position.x=x;return g};
  const M={coat:mat(),skirt:mat(),hinge:mat(),hingeL:mat(),mk:mat(),body:mat({vertexColors:true}),bodyR:mat(),oc:mat(),ic:mat()};
  const steel=mat({color:'#7d7975',metalness:1,roughness:.38}),spring=mat({color:'#474543',metalness:.9,roughness:.55,envMapIntensity:.45}),black=mat({color:'#0b0a0a',roughness:.6}),ringM=mat({color:'#0c0b0b',roughness:.5,metalness:.4}),hsM=mat({vertexColors:true});dress(hsM,{c:'#232222',t:'m'});
  const glass=mat({color:'#8f8577',roughness:.3,emissive:'#ffc98c',emissiveIntensity:.62}),led=mat({emissive:'#ffe0b0',emissiveIntensity:2});
  const plaster=mat({color:'#5c646e',roughness:.95,envMapIntensity:.4});
  const beamM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float h;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.8);float a=e*pow(h,1.7)*.55;gl_FragColor=vec4(vec3(1.,.8,.56)*a,a);}'});
  const beam=(r,x)=>{const len=230,g=new THREE.CylinderGeometry(r,r+len*.23,len,96,1,true);g.translate(x,-len/2,0);return new THREE.Mesh(g,beamM)};
  const glow=(x,y)=>{const l=new THREE.PointLight('#ffc88a',1.6,75,1.6);l.position.set(x,y,0);return l};
  const tag=(o,k)=>{o.userData.k=k;return o};

  // Huidige keuze, bijgewerkt door paint()
  let L: SiktaLook={model:'S50M',mount:'inb',body:NEUTRAL,hinge:null,coat:null,skirt:null};
  let tilted=true,ceiled=false;
  const isOp=()=>isOpbouw(L.model),isT=()=>isTilt(L.model);

  /* ---------- Opbouw: Sikta 40 en 50 (oorsprong = kantelas, spotas op x = -11) ---------- */
  const thread=(ri,ro,y0,n)=>{const p=[[ri,y0+n],[ro,y0+n]];for(let i=n;i>0;i--)p.push([ro+.5,y0+i-.5],[ro,y0+i-1]);p.push([ri,y0]);return p};
  const OP={50:{coat:[[25,4.5],[25,-75.5],[24.5,-75.5],[22.5,-51],[22.5,-36.5],[22.8,-36.2],[24,-36.2],[24,-35.2],[23.7,-35.2],[23,-34.35],[23,-27.35],[23.8,-26.5],[24,-26.5],[24,4.5]],
    skirt:[[22,-36.5],[22,-75.5],[21.6,-75.5],[14.5,-54.5],[18,-54.5],[18,-32],[19.3,-32],[20,-32.71],[20,-34.8],[19.3,-35.5],[19,-35.5],[19,-36.5]],
    ring:thread(21.4,23,-36.5,10),t:4.5,sh:17.04,end:-75,naked:-36,r:20,cy:-13},
   40:{coat:[[20,4.45],[20,-60.55],[19.5,-60.55],[17.5,-41.17],[17.5,-29.67],[17.8,-29.37],[19,-29.37],[19,4.45]],
    skirt:[[17,-29.55],[17,-60.43],[16.5,-60.43],[11,-44.55],[12.75,-44.55],[12.75,-41.55],[14.5,-41.55],[14.5,-25.05],[15.79,-25.05],[16.5,-25.76],[16.5,-27.85],[15.79,-28.55],[15.49,-28.55],[15.49,-29.55]],
    ring:thread(16.4,18,-29.55,9),t:3,sh:12,end:-60,naked:-41,r:15,cy:-9}};
  const JACK=[[6,0],[6,17],[5.15,17],[5.15,18],[6,18],[6,20],[5.25,20],[5.25,21],[6,21],[6,23],[5.3,23],[5.3,24],[6,24],[6,26],[5.15,26],[5.15,27],[6,27],[6,29],[5.25,29],[5.25,30],[6,30],[6,32],[5.3,32],[5.3,33],[6,33],[6,34.9],[5.6,35.3],[5.4,36],[5.6,36.7],[6,37.1],[4.9,39.5],[4.3,40],[3.5,39.6],[3.5,0]];
  const opbouw=m=>{
    const {size:s,variant:v}=SIKTA_MODELS[m],o=OP[s],K=''+s,g=new THREE.Group(),tip=new THREE.Group();g.add(tip);
    const coat=tag(lathe(o.coat,M.coat,-11),'coat'),skirt=tag(lathe(o.skirt,M.skirt,-11),'skirt'),ring=tag(lathe(o.ring,M.bodyR,-11),'body'),hs=tag(mesh(K+'body',M.body),'body');
    tip.add(coat,skirt,ring,hs,mesh(K+'holder',black));
    if(s===50)tip.add(mesh('50lens',glass),mesh('50led',led));else{tip.add(lathe([[0,-28.05],[12,-28.05],[14,-41.05],[0,-41.05]],glass,-11),lathe([[0,-41.2],[4,-41.2],[4,-41.1],[0,-41.1]],led,-11),mesh('40steel',steel))}
    const picks=[coat,skirt,ring,hs],sh=v==='M'?o.sh:o.t+15,dy=sh-17.04,arm=tag(mesh(K+(v==='M'?'hinge':(s===50?'50kort':'40kort')),M.hinge),'hinge');g.add(arm);picks.push(arm);
    if(s===50)g.add(mesh('50steel',steel),mesh('50ring',steel));
    if(v!=='M'){const t=tag(lathe([[6,o.t],[6,o.t+15],[3.5,o.t+15],[3.5,o.t]],M.hingeL,-11),'hinge');g.add(t);picks.push(t)}
    let inb,smb;
    if(v==='J')g.add(lathe(JACK,steel,-11,sh));
    else{
      inb={};
      if(v==='R')g.add(lathe([[5,sh],[5,sh+12],[3.5,sh+12],[3.5,sh]],steel,-11));
      for(const d of[40,50]){const g2=inb[d]=new THREE.Group(),rs=d===40?14:17,q=d===40?.75:1,clip=mesh('50clip',steel);
        const roz=tag(lathe([[d/2,1],[d/2,0],[5.1,0],[5.1,2],[rs,2],[rs,1]],M.mk,-11,sh),'hinge');
        clip.scale.set(q,1,q);clip.position.set(-11*(1-q),dy,0);g2.add(roz,clip);g.add(g2);picks.push(roz)}
      smb=new THREE.Group();const doos=tag(lathe([[25,25],[25,0],[5.1,0],[5.1,2],[23,2],[23,25]],M.mk,-11,sh),'hinge');
      smb.add(doos,lathe([[22.75,25],[22.75,23],[21,23],[21,18.5],[22.75,18.5],[22.75,17],[19.5,17],[19.5,23],[14.75,23],[14.75,25]],steel,-11,sh));
      for(const z of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(2,2,4,32),steel);c.rotation.x=Math.PI/2;c.position.set(-11,21+sh,z*23.1);smb.add(c)}
      const nut=mesh('50nut',steel);nut.position.y=dy;g.add(smb,nut);picks.push(doos);
    }
    const b=beam(o.r,-11);tip.add(b,glow(-11,o.end+27));
    return{g,tip,picks,dist:(v==='J'?460:s===40?345:392),near:v==='J'?370:s===40?285:320,cen:()=>new THREE.Vector3(tilted?(s===40?4:8):-11,o.cy+(v==='J'?16:v==='R'?3:0),0),
      upd:()=>{if(inb){for(const d of[40,50])inb[d].visible=L.mount==='inb'&&s===d;smb.visible=L.mount==='smb'}coat.visible=!!L.coat;skirt.visible=!!L.skirt;b.position.y=coat.visible||skirt.visible?o.end:o.naked}};
  };

  /* ---------- Inbouw (oorsprong = spotas, heatsink vanaf y = 11 bij Fix; kantelas op y = 0 bij Tilt) ---------- */
  const TOP35=[[11,-9.75],[12,-9.75],[12,-9],[14,-9],[14,-6],[14.5,-6],[14.5,11],[15.8,11],[15.8,12],[14.95,12.85],[14.95,15.15],[15.8,16],[17.2,16]];
  const IC35=[[17.2,-25.5],[16.5,-25.5],...TOP35];
  const IC50=[[25,-25.5],[24.3,-25.5],[20,.5],[22.75,.5],[22.75,3.5],[23,3.5],[23,27.5],[23.8,27.5],[23.8,28.48],[22.95,29.35],[22.95,32.65],[23.8,33.5],[25,33.5]];
  const T60=[[25.3,12],[24.45,12.85],[24.45,15.15],[25.3,16],[27.5,16]],T80=[[35.3,12],[34.45,12.85],[34.45,15.15],[35.3,16],[37.5,16]];
  const A3=[90,-150,-30],A3T=[180,60,-60],A4=[0,90,180,270],A4X=[45,135,225,315];
  // oc = cilinder, hs = heatsink, rim = onderkant, hole = gat in het plafond, pl = drukstukken [straal, hoogte, hoeken], x = losse delen
  const IN={
   S35F:{oc:IC35,hs:'hs35',rim:-25.5,hole:17.2,r:14.5,l:25,pl:[17.2,20,A3]},
   S45F:{oc:[[17.2,-24.5],[22.5,-24.5],[22.5,-25.5],[16.5,-25.5],...TOP35],hs:'hs35',rim:-25.5,hole:17.6,r:14.5,l:25,edge:1,x:['45b','45s']},
   S60F:{oc:[[27.5,-17.5],[29.5,-17.5],[29.5,-46.5],[28.8,-46.5],[19.5,-18.5],[21,-18.5],[21,-17.5],[23,-17.5],[23,-14.2],[23.5,-14.2],[23.5,11],[25.3,11],...T60],hs:'hs60',rim:-46.5,hole:29.5,r:25,l:45,pl:[29.5,-21,A3]},
   S75F:{oc:[[32.5,-45.5],[37.5,-45.5],[37.5,-46.5],[31.5,-46.5],[19.5,-18.5],[21,-18.5],[21,-17.5],[23,-17.5],[23,-14.2],[23.5,-14.2],[23.5,11],[25.3,11],...T60,[27.5,-14.5],[32.5,-14.5]],hs:'hs60',rim:-46.5,hole:33,r:27,l:45,edge:1,x:['75fb1','75fb2','75fbs1','75fbs2']},
   S80F:{oc:[[37.5,-23.5],[39.5,-23.5],[39.5,-52.5],[38.8,-52.5],[20,-18.5],[21.5,-18.5],[21.5,-17.5],[22.75,-17.5],[22.75,-12.5],[35.3,-12.5],...T80],hs:'hs80',rim:-52.5,hole:39.5,r:33,l:45,pl:[39.5,-27,A4]},
   S95F:{oc:[[42,-51.5],[47.5,-51.5],[47.5,-52.5],[41,-52.5],[20,-18.5],[21.5,-18.5],[21.5,-17.5],[22.75,-17.5],[22.75,-14.5],[33.5,-14.5],[33.5,11],[35.3,11],...T80,[37.5,-20.5],[42,-20.5]],hs:'hs80',rim:-52.5,hole:42.5,r:35,l:45,edge:1,x:['95fb','95fs']},
   S60T:{oc:[[29.5,-25.5],[28.8,-25.5],[27.5,-12.35],[20.5,0],[22.5,3.5],[29.5,3.5]],ic:IC35,hs:'hs35',rim:-25.5,hole:29.5,r:14.5,l:25,pl:[29.5,0,A3T],pin:0},
   S75T:{oc:[[32.5,-24.5],[37.5,-24.5],[37.5,-25.5],[31.5,-25.5],[28.3,-13.5],[22.5,-3.5],[28,-3.5],[28,6.5],[32.5,6.5]],ic:IC35,ring:[[27.75,-3],[27.25,-3.5],[22.5,-3.5],[20.5,0],[23.65,5.5],[27.25,5.5],[27.75,5]],hs:'hs35',rim:-25.5,hole:33,r:14.5,l:25,edge:1,pin:0,x:['75tb1','75tb2','75tbs1','75tbs2','75thb1','75thb2'],xb:['75th1','75th2']},
   S80T:{oc:[[39.5,-25.5],[38.8,-25.5],[33.9,-7.7],[29.5,0],[31.5,3.5],[39.5,3.5]],ic:IC50,hs:'hs50i',up:17.5,rim:-25.5,hole:39.5,r:22,l:45,pl:[39.5,0,A4X],pin:7.4},
   S95T:{oc:[[42,-24.5],[47.5,-24.5],[47.5,-25.5],[41,-25.5],[35,-9.6],[31.5,-3.5],[37.5,-3.5],[37.5,6.5],[42,6.5]],ic:IC50,ring:[[29.5,0],[31.5,-3.5],[36.76,-3.5],[37.26,-3],[37.26,5],[36.76,5.5],[32.65,5.5]],hs:'hs50i',up:17.5,rim:-25.5,hole:42.5,r:22,l:45,edge:1,pin:7.4,x:['95tb','95ts','95tq'],xb:['95th']}};
  const inbouw=m=>{
    const o=IN[m],u=o.up||0,g=new THREE.Group(),tip=new THREE.Group();g.add(tip);
    const oc=tag(lathe(o.oc,M.oc),'coat'),picks=[oc];g.add(oc);
    if(o.ic){const c=tag(lathe(o.ic,M.ic),'skirt');tip.add(c);picks.push(c)}
    if(o.ring)g.add(lathe(o.ring,ringM));
    const hs=mesh(o.hs,hsM);hs.position.y=u;tip.add(hs);
    if(o.l===25)tip.add(lathe([[14,7.5],[14,-5.5],[12.6,-5.5],[12.3,-4.2],[10.6,7.5]],black),lathe([[0,6.6],[4.6,6.6],[8.6,3.2],[12.1,-3.6],[12.4,-5],[0,-5]],glass),lathe([[0,-5.2],[3.2,-5.2],[3.2,-5.1],[0,-5.1]],led));
    else tip.add(lathe([[17.6,7.5],[20.6,-5],[22.6,-9],[22.6,-13.5],[21.6,-13.5],[21.4,-10],[16.6,7.5]],black,0,u),lathe([[0,6],[6.4,6],[14.6,1],[20,-8],[21.3,-11],[21.3,-13],[0,-13]],glass,0,u),lathe([[0,-13.2],[5,-13.2],[5,-13.1],[0,-13.1]],led,0,u));
    for(const k of o.x||[])g.add(mesh(k,/^(45b|95fb|95tb|75[ft]b\d)$/.test(k)?spring:steel));for(const k of o.xb||[])g.add(mesh(k,ringM));
    if(o.pin!=null)for(const[k,s]of[['75tss1',-1],['75tss2',1]]){const q=mesh(k,steel);q.position.z=s*o.pin;g.add(q)}
    if(o.pl)for(const a of o.pl[2]){const q=new THREE.Group();q.add(mesh('vb',steel),mesh('vk',steel));q.position.x=29.5-o.pl[0];const w=new THREE.Group();w.add(q);w.rotation.y=Math.PI-a*Math.PI/180;w.position.y=o.pl[1];g.add(w)}
    const b=beam(o.r,0);b.position.y=o.rim;tip.add(b,glow(0,o.rim+(o.l===45?14:10)));
    // Plafondplaat van 12,5 mm
    const y=o.rim+(o.edge?1.02:0),c=lathe([[o.hole,0],[1400,0],[1400,12.5],[o.hole,12.5]],plaster,0,y);g.add(c);
    const big=/^S[89]/.test(m);
    return{g,tip,picks,dist:big?430:m==='S35F'?320:370,near:big?340:m==='S35F'||m==='S45F'?250:300,cen:()=>ceiled?new THREE.Vector3(0,o.rim,0):new THREE.Vector3(0,(o.rim+({hs35:59,hs60:43.5,hs80:37.5,hs50i:47}[o.hs]+u))/2-4,0),upd:()=>{c.visible=ceiled}};
  };

  const cache={};let cur;
  const pick=()=>{const c=cache[L.model]||(cache[L.model]=isOp()?opbouw(L.model):inbouw(L.model));if(c!==cur){if(cur)sc.remove(cur.g);cur=c;sc.add(c.g)}return c};
  const ctl=new OrbitControls(cam,R.domElement);ctl.enablePan=false;ctl.enableDamping=!matchMedia('(prefers-reduced-motion:reduce)').matches;ctl.dampingFactor=.08;ctl.minDistance=120;ctl.maxDistance=800;
  let dirty=1,goal=null,vi=1,frame=0;const aim=()=>tilted&&(isOp()||isT())?Math.PI/6:0;let ang=aim();const need=()=>{dirty=30};ctl.addEventListener('change',need);
  const VIEW=[[-.25,.12,1],[.75,-1.05,.62],[-.55,1.05,.8]],VC=[[-.25,-.3,1],[.75,-1.05,.62],[-.55,1.05,.8]];
  const go=(i,now)=>{vi=i;const fit=Math.max(1.08,1.02*view.clientHeight/Math.max(1,view.clientWidth)),d=new THREE.Vector3(...(ceiled&&!isOp()?VC:VIEW)[i]).normalize().multiplyScalar((i===1?cur.near:cur.dist)*fit).add(cur.cen());goal={p:d,t:cur.cen()};if(now){cam.position.copy(d);ctl.target.copy(goal.t);goal=null}need()};
  const calm=()=>!ctl.enableDamping;
  ctl.addEventListener('start',()=>goal=null);
  let shown='';
  const paint=(look: SiktaLook)=>{
    L=look;const c=pick(),swapped=shown!==L.model;shown=L.model;
    dress(M.body,L.body);dress(M.bodyR,L.body);
    const hinge=L.hinge||NEUTRAL;dress(M.hinge,hinge);dress(M.hingeL,hinge,1);dress(M.mk,hinge,1);
    dress(M.coat,L.coat||NEUTRAL,1);dress(M.skirt,L.skirt||NEUTRAL,1);
    // Inbouw: tot de backend cilinders kent, volgt de buitencilinder de coat en de binnencilinder de skirt.
    dress(M.oc,L.coat||L.body,1);dress(M.ic,L.skirt||L.body,1);
    c.upd();if(swapped){ang=aim();go(vi===2?1:vi,calm())}need()};
  const ray=new THREE.Raycaster();let dn;
  R.domElement.addEventListener('pointerdown',e=>dn=[e.clientX,e.clientY]);
  R.domElement.addEventListener('pointerup',e=>{if(!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>5||!cur)return;const b=R.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
    const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true},h=ray.intersectObjects(cur.picks.filter(vis),true)[0];if(!h)return;let o=h.object;while(o&&!o.userData.k)o=o.parent;if(o)onPick(o.userData.k)});
  let first=1;const size=new ResizeObserver(()=>{const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;R.setSize(w,h);cam.aspect=w/h;cam.setViewOffset(w,h,0,h*.02,w,h);cam.updateProjectionMatrix();if(first&&cur){first=0;go(1,1)}need();draw()});
  const draw=()=>{if(!cur)return;cur.tip.rotation.z=ang;R.render(sc,cam)};
  size.observe(view);
  const loop=()=>{frame=requestAnimationFrame(loop);const to=aim();if(Math.abs(to-ang)>.0005){ang=ctl.enableDamping?ang+(to-ang)*.12:to;dirty=30}
    if(goal){cam.position.lerp(goal.p,.12);ctl.target.lerp(goal.t,.12);if(cam.position.distanceTo(goal.p)<.4)goal=null;dirty=30}
    ctl.update();if(dirty>0){dirty--;draw()}};
  loop();
  return {
    paint,
    view: (i: number) => { if (cur) go(i, calm()); },
    setTilted: (value: boolean) => { tilted = value; need(); },
    setCeiled: (value: boolean) => { ceiled = value; if (cur) go(ceiled ? 1 : vi, calm()); need(); },
    dispose: () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      ctl.dispose();
      for (const c of Object.values(cache)) c.g.traverse((o) => { o.material?.dispose?.(); });
      for (const g of Object.values(geo)) g.dispose();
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
