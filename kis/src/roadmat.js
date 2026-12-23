// Yol səthləri: adi / realistik torpaq / daş döşəmə. Naxış dünya koordinatından piksel-piksel hesablanır, ona görə heç yerdə təkrarlanmır.
import * as THREE from 'three';
const GLSL = /* glsl */`
varying vec3 vWp; varying vec3 vKind;
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1,0)).x,f.x),mix(h3(i+vec2(0,1)).x,h3(i+vec2(1,1)).x,f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.13+7.1)*.27+vn(p*4.7+3.3)*.15+vn(p*9.9+1.7)*.08; }
// yumru/oval daşlar: hər xanada bir daş, təsadüfi yer, ölçü, uzunluq, bucaq; x: daş örtüyü, y: qabarıqlıq, z,w: işıq üçün istiqamət
vec4 stones(vec2 q, float keep, out vec3 id){
  vec2 c=floor(q); float a=-1.,b=-1.; vec2 off=vec2(0.); id=vec3(.5);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g=c+vec2(i,j); vec3 r=h3(g), s=h3(g+71.7); if(s.z>keep) continue;
    vec2 d=q-g-.5-(r.xy-.5)*.62; float t=r.z*6.283, cs=cos(t), sn=sin(t); vec2 e=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y)/vec2(1.,mix(.62,.98,s.x));
    if(dot(d,d)>1.) continue; float an=atan(e.y,e.x), bump=1.+.10*sin(an*3.+s.y*6.283)+.05*sin(an*5.+r.x*6.283), R=mix(.40,.74,s.y*s.y*.6+r.x*.4), k=1.-length(e)/(R*bump);
    if(k>a){ b=a; a=k; off=d/R; id=vec3(r.x,s.x,s.y); } else if(k>b) b=k;
  }
  return vec4(smoothstep(.0,.07,a)*smoothstep(.015,.12,a-max(b,0.)), 1.-(1.-clamp(a,0.,1.))*(1.-clamp(a,0.,1.)), off);
}`;
const MAIN = /* glsl */`
if (vKind.x + vKind.y > .003) {
  vec2 p=vWp.xz; float L=abs(vKind.z); vec2 sun=normalize(vec2(-.55,.5));
  float big=fb(p*.33), mid=fb(p*1.7+11.), fine=mix(vn(p*13.)*.5+vn(p*31.)*.5,.5,smoothstep(.03,.12,vPx));
  float sk=vKind.y<.99?smoothstep(.35,.65,vKind.y+(vn(p*1.3)-.5)*.5*step(.01,vKind.y)):1.;
  if(sk<.999){                                              // torpaq
    vec3 earth=mix(vec3(.225,.142,.082),vec3(.405,.285,.180),smoothstep(.25,.72,mid*.6+big*.4)); earth=mix(earth,vec3(.150,.098,.060),smoothstep(.60,.78,vn(p*.55+40.))*.55);
    float rut=smoothstep(.20,.0,abs(L-.46+(vn(p*.45)-.5)*.10)); earth*=1.-rut*.20*(.6+.4*mid); earth*=.80+.40*fine;
    if(vPx<.07){ vec3 pid; vec4 peb=stones(p*7.+vn(p*2.)*1.3,.06,pid); earth=mix(earth,mix(vec3(.21,.18,.145),vec3(.36,.32,.27),pid.x)*(1.+.35*dot(peb.zw,sun)),peb.x*(1.-smoothstep(.02,.07,vPx))*.9); }
    float gr=smoothstep(.80,1.02,L+(mid-.5)*.55)*.75+smoothstep(.13,.0,L)*smoothstep(.50,.66,vn(p*1.1+90.))*.55; earth=mix(earth,mix(vec3(.105,.135,.045),vec3(.21,.23,.09),fine),gr*smoothstep(.35,.6,mid+fine*.25));
    diffuseColor.rgb=mix(diffuseColor.rgb,earth,smoothstep(0.,1.,vKind.x));
  }
  if(sk>.001){                                              // daş döşəmə
    vec3 pave=vec3(.262,.240,.210)*(.84+.32*big);
    if(vPx<.34){
      vec2 w=vec2(vn(p*.8),vn(p*.8+31.))-.5; vec3 id; vec4 st=stones((p+w*.55)*2.35,.955,id);
      vec3 sc=mix(vec3(.215,.205,.190),vec3(.455,.430,.385),id.x); sc=mix(sc,vec3(.36,.285,.215),step(.84,id.y)*.6); sc=mix(sc,vec3(.225,.245,.265),step(id.y,.16)*.7);
      sc*=.80+.34*st.y; sc*=1.+.42*dot(st.zw,sun)*(1.-st.y*.7); sc*=.86+.28*(vn(p*17.+id.z*50.)*.6+fine*.4); sc*=.88+.24*big;
      vec3 joint=mix(vec3(.105,.078,.052),vec3(.205,.158,.108),mid)*(.8+.4*fine); joint=mix(joint,vec3(.085,.110,.040),smoothstep(.56,.70,vn(p*.9+17.))*.55);
      pave=mix(mix(joint,sc,st.x*(1.-smoothstep(.90,1.0,L+(vn(p*1.6)-.5)*.16))),pave,smoothstep(.10,.34,vPx)*(1.-smoothstep(.9,1.,L)));
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,pave,sk);
  }
}`;
export function roadMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.name = 'yol';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aKind; varying vec3 vWp; varying vec3 vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz; vKind=aKind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <color_fragment>', 'float vPx=max(length(dFdx(vWp.xz)),length(dFdy(vWp.xz)));\n#include <color_fragment>\n' + MAIN);
  }; return m;
}
