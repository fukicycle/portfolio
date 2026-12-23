/**
 * ヒーローの色ガラス。1枚の画面いっぱいのシェーダーで、目からの光が手前のガラスから順に抜けていく様子を計算する。
 * - 縁の丸み（面取り）で光が曲がり、赤・緑・青で曲がり方が違うので虹が出る
 * - 色は「通した光」のかけ算。重なるほど深くなる
 * - 奥の地には、ガラスを抜けた色のついた影が落ちる
 * 奥に置くのは、地の2色のグラデーションと、h1 と同じ位置に描いた名前。
 */
export interface Pane {
  x: number; string: number; w: number; h: number; reach: number;
  color: [number, number, number];
  /** 振れ角・角速度、ねじれ・その速度 */
  a: number; v: number; t: number; tv: number;
}

const COUNT = 7;
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 res; uniform float px; uniform float scale;
uniform sampler2D ink;
uniform vec3 inkC, g1, g2;
uniform vec4 geo[${COUNT}];   // x, 紐の長さ, 半幅, 半高
uniform vec4 pose[${COUNT}];  // cos, sin, cos(ねじれ), sin(ねじれ)
uniform vec3 tint[${COUNT}];

float box(vec2 q, vec2 b, float r){ vec2 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
vec2 toLocal(vec2 p, vec4 g, vec4 s){
  vec2 r=p-vec2(g.x,-8.);
  r=vec2(s.x*r.x+s.y*r.y, -s.y*r.x+s.x*r.y);
  r.y-=g.y+g.w;
  return r;
}
vec3 ground(vec2 p){
  float k=clamp(dot(p/res,vec2(.42,.72))/.98,0.,1.);
  return mix(g1,g2,k);
}
// 1色ぶんの光をたどる。ior が大きいほど曲がる
float trace(vec2 p, float ior, vec3 ch){
  float T=1., add=0.;
  for(int i=0;i<${COUNT};i++){
    vec4 g=geo[i], s=pose[i];
    float wide=g.z*max(s.z,.22), rad=min(16.*scale,wide), bevel=min(20.*scale,wide*.62);
    vec2 q=toLocal(p,g,s);
    vec2 half_=vec2(wide,g.w);
    float d=box(q,half_,rad);
    // 紐
    if(q.y<-g.w && q.y>-g.w-g.y){ float l=1.-smoothstep(.5*scale,1.3*scale+px,abs(q.x)); T*=1.-.5*l; }
    // 色のついた影
    vec2 sq=toLocal(p-vec2(34.,52.)*scale,g,s);
    float sd=box(sq,half_,rad);
    float sh=(1.-smoothstep(-30.*scale,26.*scale,sd))*smoothstep(-px,px,d);
    float tc=dot(tint[i],ch);
    T*=mix(1.,.62+.42*tc,sh*.6);
    float inside=1.-smoothstep(-px,px,d);
    if(inside<=0.) continue;
    vec2 e=vec2(1.,0.);
    vec2 n=normalize(vec2(box(q+e,half_,rad)-box(q-e,half_,rad), box(q+e.yx,half_,rad)-box(q-e.yx,half_,rad))+1e-5);
    float k=clamp(1.+d/bevel,0.,1.); k=k*k;
    // 面のゆらぎ（手吹きガラスのわずかな波）
    vec2 wob=vec2(sin(q.y*.013/scale+float(i)*2.), cos(q.x*.02/scale+q.y*.006/scale+float(i)))*1.8*scale;
    vec2 off=-n*k*bevel*1.5 + vec2(s.w*26.*scale,0.) + wob;
    vec2 wn=vec2(s.x*n.x-s.y*n.y, s.y*n.x+s.x*n.y);
    // 光の筋：ねじれると面を横切って走る
    float u=(q.x/max(s.z,.22)+q.y*.34)/g.z - s.w*5.;
    float glare=smoothstep(.0,.05,sin(u*1.15+float(i)*1.9)-.80)*.17 + smoothstep(.0,.03,sin(u*1.15+float(i)*1.9+.55)-.95)*.22;
    float rim=1.-smoothstep(0.,3.2*scale+px,-d);
    float lit=max(dot(wn,normalize(vec2(-.6,-.8))),0.);
    float lit2=max(dot(wn,normalize(vec2(.6,.8))),0.);
    float spec=rim*(.25+.75*lit+.35*lit2)+k*lit*.28+glare;
    // 縁の虹
    float hue=dot(ch,vec3(0.,.33,.67));
    float film=(.5+.5*cos(6.2832*(k*1.6+hue+s.w*.9+q.y/(g.w*3.))))*k*(1.-k)*1.25;
    // 色ガラスは光を通すだけでなく、自分も少し光る（青い空の上でも赤や黄が濁らない）
    float edge=k*k, fall=smoothstep(-1.,1.,q.y/g.w);
    float glow=tc*tc*(.2+.16*fall+.22*edge);
    add+=T*inside*(spec*.8+film*.5+glow);
    float body=mix(tc,tc*tc,.35)*(.86-.1*fall-.2*edge);
    T*=mix(1.,body*(1.-min(spec,1.)*.55),inside);
    p+=inside*off*ior;
  }
  vec3 c=ground(p);
  float a=texture2D(ink,p/res).a;
  c=mix(c,inkC,a);
  return dot(c,ch)*T+add;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,0.)*px; p.y=res.y-gl_FragCoord.y*px;
  vec3 c=vec3(trace(p,.86,vec3(1.,0.,0.)),trace(p,1.,vec3(0.,1.,0.)),trace(p,1.16,vec3(0.,0.,1.)));
  // 下端は、ページの地へすっと抜ける
  gl_FragColor=vec4(c,1.);
}`;

const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as [number, number, number];

// 通す光の色。作品の色ガラスと同じ4色と、透明
const SHU: Pane['color'] = [1, 0.42, 0.3];
const AI: Pane['color'] = [0.36, 0.62, 1];
const YAMABUKI: Pane['color'] = [1, 0.79, 0.2];
const ASAGI: Pane['color'] = [0.3, 0.88, 0.84];
const CLEAR: Pane['color'] = [0.8, 0.88, 0.93];

// [横位置, 紐の長さ, 幅, 高さ] は画面に対する割合。手前から順
const WIDE: [number, number, number, number, Pane['color']][] = [
  [0.60, 0.10, 0.082, 0.60, CLEAR],
  [0.145, 0.06, 0.092, 0.50, SHU],
  [0.655, 0.02, 0.100, 0.44, YAMABUKI],
  [0.205, 0.17, 0.076, 0.52, ASAGI],
  [0.865, 0.04, 0.092, 0.56, AI],
  [0.925, 0.12, 0.070, 0.36, SHU],
  [0.415, 0.03, 0.072, 0.34, AI],
];
const TALL: typeof WIDE = [
  [0.56, 0.12, 0.17, 0.46, CLEAR],
  [0.17, 0.05, 0.20, 0.34, SHU],
  [0.68, 0.03, 0.21, 0.30, YAMABUKI],
  [0.29, 0.13, 0.16, 0.44, ASAGI],
  [0.88, 0.09, 0.18, 0.50, AI],
  [0.97, 0.03, 0.14, 0.28, SHU],
  [0.44, 0.02, 0.14, 0.20, AI],
];

export function createGlass(canvas: HTMLCanvasElement, name: HTMLElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  // 組み立てに失敗したら、ふつうの h1 をそのまま見せる
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const loc = { res: u('res'), px: u('px'), scale: u('scale'), geo: u('geo'), pose: u('pose'), tint: u('tint') };
  const css = getComputedStyle(document.documentElement);
  gl.uniform3fv(u('inkC'), hex(css.getPropertyValue('--ink-hex').trim()));
  gl.uniform3fv(u('g1'), hex(css.getPropertyValue('--sky-1').trim()));
  gl.uniform3fv(u('g2'), hex(css.getPropertyValue('--sky-2').trim()));

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const panes: Pane[] = WIDE.map(([, , , , color], i) => ({
    x: 0, string: 0, w: 0, h: 0, reach: 1, color,
    a: Math.sin(i * 2.4) * 0.07, v: 0, t: Math.sin(i * 1.7 + 0.6) * 0.5, tv: 0,
  }));
  let W = 1, H = 1, scale = 1;
  const geo = new Float32Array(COUNT * 4), pose = new Float32Array(COUNT * 4), tint = new Float32Array(COUNT * 3);
  const paper = document.createElement('canvas');

  /** 名前を、h1 とぴったり同じ場所に描く */
  const paint = (ratio: number) => {
    paper.width = Math.round(W * ratio);
    paper.height = Math.round(H * ratio);
    const c = paper.getContext('2d')!;
    c.scale(ratio, ratio);
    const cs = getComputedStyle(name);
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    c.fillStyle = '#000';
    const o = canvas.getBoundingClientRect();
    name.querySelectorAll<HTMLElement>('.line').forEach((el) => {
      const r = el.getBoundingClientRect();
      const m = c.measureText(el.textContent ?? '');
      const pad = (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      c.fillText(el.textContent ?? '', r.left - o.left, r.top - o.top + pad + m.fontBoundingBoxAscent);
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
  };

  const layout = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, W < 900 ? 2 : 1.5);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const tall = W < 900 && H > W;
    scale = tall ? 0.72 : Math.min(1.3, Math.max(0.7, W / 1440));
    (tall ? TALL : WIDE).forEach(([x, s, w, h], i) => {
      const p = panes[i];
      p.x = x * W; p.string = s * H + 8; p.w = w * W; p.h = h * H; p.reach = p.string + p.h / 2;
      tint.set(p.color, i * 3);
    });
    gl.uniform2f(loc.res, W, H);
    gl.uniform1f(loc.px, 1 / ratio);
    gl.uniform1f(loc.scale, scale);
    gl.uniform3fv(loc.tint, tint);
    paint(Math.min(devicePixelRatio || 1, 2));
  };

  const draw = () => {
    panes.forEach((p, i) => {
      geo.set([p.x, p.string, p.w / 2, p.h / 2], i * 4);
      pose.set([Math.cos(p.a), Math.sin(p.a), Math.cos(p.t), Math.sin(p.t)], i * 4);
    });
    gl.uniform4fv(loc.geo, geo);
    gl.uniform4fv(loc.pose, pose);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const center = (p: Pane) => ({ x: p.x - Math.sin(p.a) * p.reach, y: Math.cos(p.a) * p.reach - 8 });
  const hit = (x: number, y: number) => panes.findIndex((p) => {
    const c = center(p);
    return Math.abs(x - c.x) < p.w / 2 && Math.abs(y - c.y) < p.h / 2;
  });
  return { panes, layout, draw, center, hit };
}
