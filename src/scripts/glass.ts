/**
 * ガラスを描くところ。画面いっぱいのシェーダー1枚で、目からの光が手前のガラスから順に抜けていく様子を計算する。
 * - 縁の面取りと板のねじれで光が曲がる。赤・緑・青で曲がり方が違うので、縁と細い線にだけ虹が出る
 * - ガラスは無色。色は地の2色と墨だけで、虹はガラスから生まれるものだけにする
 * 動きは stage.ts が決める。ここは「いまの姿」を受け取って描くだけ。
 */
export const COUNT = 7;

export interface Pose {
  x: number; y: number;
  /** 幅と高さの半分 */
  hw: number; hh: number;
  /** 板の下向き。0 で真下、正で右へ */
  a: number;
  /** 縦の軸まわりのねじれ */
  yaw: number;
  radius: number;
  /** 0〜1。作品の画面を映す濃さ */
  print: number;
  /** 新しいほうの絵を映すか */
  to: boolean;
  /** 紐：根元の位置と濃さ */
  ax: number; ay: number; cord: number;
}
export interface Wheel { x: number; y: number; r: number; a: number; on: number; road: number }
export interface Ink { tex: WebGLTexture; x: number; y: number; w: number; h: number; reveal?: number; veil?: number }

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 res; uniform float px, scale;
uniform vec3 inkC, g1, g2;
uniform sampler2D ink0, ink1, picA, picB;
uniform vec4 box0, box1;
uniform float reveal;
uniform vec2 veil;            // 文字のうすさ。1 に近いほど、ガラスを通したところ以外は見えない
uniform vec4 geo[${COUNT}];   // 中心, 半幅, 半高
uniform vec4 pose[${COUNT}];  // 下向きの単位ベクトル, cos(ねじれ), sin(ねじれ)
uniform vec4 ext[${COUNT}];   // 角丸, 絵の濃さ, 左から何枚目, 新しい絵か
uniform vec4 cord[${COUNT}];  // 根元, 結び目
uniform float cordA[${COUNT}];
uniform vec4 wheel;           // 中心, 半径, 角度
uniform vec2 wheelA;          // 車輪の濃さ, 道の濃さ

float box(vec2 q, vec2 b, float r){ vec2 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/max(dot(v,v),1.),0.,1.)); }
float at(sampler2D t, vec4 b, vec2 p){
  vec2 u=(p-b.xy)/b.zw;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 0.;
  return texture2D(t,u).a;
}
float line(float d, float w){ return 1.-smoothstep(w-px*.5,w+px,d); }

float trace(vec2 p, float ior, vec3 ch){
  float T=1., add=0., seen=0.;
  float hue=dot(ch,vec3(0.,.33,.67));
  float edgeTint=dot(vec3(.42,.66,.78),ch), faceTint=dot(vec3(.93,.968,.985),ch);
  for(int i=0;i<${COUNT};i++){
    if(cordA[i]>.01) T*=1.-.5*cordA[i]*line(seg(p,cord[i].xy,cord[i].zw),.55);
    vec4 g=geo[i], s=pose[i], e=ext[i];
    vec2 r=p-g.xy, right=vec2(s.y,-s.x);
    vec2 q=vec2(dot(r,right),dot(r,s.xy));
    float thick=7.*scale, hx=g.z*abs(s.z)+thick*abs(s.w);
    if(abs(q.x)>hx+80.*scale||abs(q.y)>g.w*1.3+90.*scale) continue;
    // 遠近：ねじれた板は、手前の辺が長く見える
    float across=clamp(q.x/hx,-1.,1.);
    float pf=1.+across*g.z*s.w*(s.z<0.?-1.:1.)/(1100.*scale);
    vec2 f=vec2(q.x,q.y*pf), half_=vec2(hx,g.w);
    float rad=min(e.x,hx), d=box(f,half_,rad);
    // 地に落ちる、うすい影
    float sd=box(f-vec2(dot(vec2(20.,38.)*scale,right),dot(vec2(20.,38.)*scale,s.xy)),half_,rad);
    T*=1.-.13*(1.-smoothstep(-26.*scale,30.*scale,sd))*smoothstep(-px,px,d);
    float in_=1.-smoothstep(-px,px*.6,d);
    if(in_<=0.) continue;
    float bevel=min(mix(15.,7.,e.y)*scale,hx*.6);
    vec2 h=vec2(1.,0.);
    vec2 n=normalize(vec2(box(f+h,half_,rad)-box(f-h,half_,rad),box(f+h.yx,half_,rad)-box(f-h.yx,half_,rad))+1e-5);
    float k=clamp(1.+d/bevel,0.,1.); k*=k;
    vec2 wn=right*n.x+s.xy*n.y;
    // 光の反射：板が光のほうを向いた瞬間に、面がさっと白く光る
    float turn=s.w*sign(s.z+1e-4);
    float g0=turn*2.6+across*.42+f.y/g.w*.55+float(i)*.31;
    float sweep=smoothstep(.90,1.,cos(g0*1.6-.9))*.34+smoothstep(.985,1.,cos(g0*1.6-1.45))*.3;
    float lit=max(dot(wn,vec2(-.6,-.8)),0.), lit2=max(dot(wn,vec2(.6,.8)),0.);
    float rim=1.-smoothstep(.0,1.5*scale+px,-d);
    float spec=rim*(.35+.65*lit+.3*lit2)+k*lit*.42+sweep;
    spec*=1.-.55*e.y;
    float film=(.5+.5*cos(6.2832*(k*1.35+hue+turn*1.2+f.y/(g.w*2.6))))*k*(1.-k)*1.5;
    add+=T*in_*(spec*.92+film*.42);
    T*=mix(1.,mix(faceTint,edgeTint,k*.75)*(1.-min(spec,1.)*.85),in_);
    // 作品の画面。面のねじれと縁の屈折を受ける
    vec2 off=-n*k*bevel*2.1;
    if(e.y>.01){
      // 正面を向いたら絵が欠けずにつながるよう、曲げるのはわずかに。ねじれているあいだだけ大きくずれる
      vec2 u=vec2((e.z+clamp((q.x+off.x*.12*ior)/hx,-1.,1.)*.5+.5)/${COUNT}.,(f.y+off.y*.12*ior)/g.w*.5+.5);
      u.x+=turn*.05*ior;
      vec4 c=e.w>.5?texture2D(picB,u):texture2D(picA,u);
      float a=c.a*e.y*in_;
      add+=T*dot(c.rgb,ch)*e.y*in_;
      T*=1.-a;
      if(T<.004) return add;
    }
    // 奥の景色：少しだけ大きく、ずれて見える
    off+=vec2(-q.x*.13+turn*30.*scale,-q.y*.035);
    seen=max(seen,in_);
    if(in_>.5) p+=(right*off.x+s.xy*off.y)*ior;
  }
  // 車輪：ガラスの管を丸めた輪と、28本の細いスポーク
  float spoke=0.;
  if(wheelA.x>.01){
    vec2 r=p-wheel.xy; float l=length(r), tube=7.*scale, d=abs(l-wheel.z)-tube;
    vec2 n=r/max(l,1.)*sign(l-wheel.z);
    float in_=(1.-smoothstep(-px,px,d))*wheelA.x, k=clamp(1.+d/tube,0.,1.); k*=k;
    float lit=max(dot(n,vec2(-.6,-.8)),0.);
    float ang=atan(r.x,r.y);
    float film=(.5+.5*cos(6.2832*(k+hue)+ang*3.))*k*(1.-k)*1.6;
    add+=T*in_*(k*lit*.9+.18*k+film*.4+.12);
    T*=1.-in_*(.1+.42*k*(1.-dot(vec3(.3,.7,.85),ch)*.5));
    p-=in_*n*k*34.*scale*ior;
    seen=max(seen,(1.-smoothstep(wheel.z-px,wheel.z+px,l))*wheelA.x*.45);
    float st=6.28318/28., m=mod(ang-wheel.w,st)-st*.5;
    float inR=smoothstep(wheel.z*.075,wheel.z*.085,l)*(1.-smoothstep(wheel.z-tube*2.,wheel.z-tube,l));
    spoke=line(abs(sin(m))*l,.35)*inR*.5*wheelA.x;
    spoke=max(spoke,line(abs(l-wheel.z*.08),.6)*wheelA.x);
  }
  vec3 c=mix(g1,g2,clamp(dot(p/res,vec2(.42,.72))/.98,0.,1.));
  // 名前は、風が左から右へ渡るのに合わせて現れる
  float front=1.-smoothstep(reveal-.22,reveal,p.x/res.x);
  float a=max(at(ink0,box0,p+vec2((1.-front)*60.*scale,0.))*front*(1.-veil.x*(1.-seen)),at(ink1,box1,p)*(1.-veil.y*(1.-seen)));
  a=max(a,spoke);
  a=max(a,line(abs(p.y-wheel.y-wheel.z-7.*scale),.5)*wheelA.y*.6);
  return dot(mix(c,inkC,a),ch)*T+add;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x*px,res.y-gl_FragCoord.y*px);
  gl_FragColor=vec4(trace(p,.8,vec3(1.,0.,0.)),trace(p,1.,vec3(0.,1.,0.)),trace(p,1.22,vec3(0.,0.,1.)),1.);
}`;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

export function createGlass(canvas: HTMLCanvasElement) {
  // 透明にしておく。まだ描けていない瞬間は、黒ではなくページの地がそのまま見える
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.bindAttribLocation(prog, 0, 'p');
  gl.linkProgram(prog);
  // 組み立てに失敗したら、動きのないふつうのページを見せる
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const cache = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(prog, n)); return cache.get(n)!; };
  const css = getComputedStyle(document.documentElement);
  gl.uniform3fv(u('inkC'), hex(css.getPropertyValue('--ink-hex').trim()));
  gl.uniform3fv(u('g1'), hex(css.getPropertyValue('--sky-1').trim()));
  gl.uniform3fv(u('g2'), hex(css.getPropertyValue('--sky-2').trim()));
  ['ink0', 'ink1', 'picA', 'picB'].forEach((n, i) => gl.uniform1i(u(n), i));

  const texture = (src: TexImageSource | null, old?: WebGLTexture) => {
    const t = old ?? gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  };
  const empty = texture(null);

  let W = 1, H = 1;
  const resize = (ratio: number, scale: number) => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('res'), W, H);
    gl.uniform1f(u('px'), 1 / ratio);
    gl.uniform1f(u('scale'), scale);
  };

  const F = (n: number) => new Float32Array(COUNT * n);
  const geo = F(4), pose = F(4), ext = F(4), cord = F(4), cordA = F(1);
  const bind = (unit: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  const draw = (poses: Pose[], wheel: Wheel, inks: Ink[], pics: [WebGLTexture?, WebGLTexture?], slots: number[]) => {
    poses.forEach((p, i) => {
      const dx = Math.sin(p.a), dy = Math.cos(p.a);
      geo.set([p.x, p.y, p.hw, p.hh], i * 4);
      pose.set([dx, dy, Math.cos(p.yaw), Math.sin(p.yaw)], i * 4);
      ext.set([p.radius, p.print, slots[i], p.to ? 1 : 0], i * 4);
      cord.set([p.ax, p.ay, p.x - dx * p.hh, p.y - dy * p.hh], i * 4);
      cordA[i] = p.cord;
    });
    gl.uniform4fv(u('geo'), geo); gl.uniform4fv(u('pose'), pose); gl.uniform4fv(u('ext'), ext);
    gl.uniform4fv(u('cord'), cord); gl.uniform1fv(u('cordA'), cordA);
    gl.uniform4f(u('wheel'), wheel.x, wheel.y, Math.max(wheel.r, 1), wheel.a);
    gl.uniform2f(u('wheelA'), wheel.on, wheel.road);
    [0, 1].forEach((k) => {
      const ink = inks[k];
      bind(k, ink?.tex ?? empty);
      if (ink) gl.uniform4f(u(`box${k}`), ink.x, ink.y, ink.w, ink.h); else gl.uniform4f(u(`box${k}`), -9, -9, 1, 1);
    });
    gl.uniform2f(u('veil'), inks[0]?.veil ?? 0, inks[1]?.veil ?? 0);
    gl.uniform1f(u('reveal'), inks[0]?.reveal ?? 9);
    bind(2, pics[0] ?? empty); bind(3, pics[1] ?? empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { resize, draw, texture };
}
