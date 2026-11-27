/* GLSL for the RE:START Pulse orb. Simplex noise by Ian McEwan / Ashima Arts (MIT). */

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

export const orbVertex = /* glsl */ `
${NOISE}
uniform float uTime;
uniform float uAmp;
uniform float uPulse;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;
varying vec3 vPos;
void main(){
  vec3 p = position;
  float n = snoise(p * 0.95 + vec3(uTime * 0.18, uTime * 0.14, uTime * 0.1));
  float n2 = snoise(p * 2.4 - vec3(uTime * 0.25));
  float d = n * uAmp + n2 * uAmp * 0.22;
  p += normal * (d + uPulse * 0.05);
  vNoise = n;
  vPos = p;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vView = -mv.xyz;
  vNormal = normalize(normalMatrix * (normal + vec3(n2 * 0.18)));
  gl_Position = projectionMatrix * mv;
}
`;

export const orbFragment = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uRim;
uniform vec3 uAccent;
uniform float uIntensity;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;
varying vec3 vPos;
void main(){
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vView);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 2.4);
  // flowing internal energy bands
  float bands = sin(vPos.y * 6.0 + vNoise * 3.0 + uTime * 0.8) * 0.5 + 0.5;
  bands = smoothstep(0.65, 1.0, bands) * 0.35;
  vec3 col = mix(uCore, uRim, smoothstep(0.0, 1.0, fres + vNoise * 0.12));
  col += uAccent * bands * (0.4 + uIntensity * 0.4);
  col += uRim * pow(fres, 1.6) * 0.9 * uIntensity;
  // soft specular highlight from the upper left
  vec3 l = normalize(vec3(-0.5, 0.8, 0.6));
  float spec = pow(max(dot(reflect(-l, n), v), 0.0), 28.0);
  col += vec3(1.0) * spec * 0.55;
  float alpha = clamp(0.62 + fres * 0.38 + bands * 0.2, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

export const haloVertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export const haloFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
varying vec2 vUv;
void main(){
  float d = distance(vUv, vec2(0.5));
  float g = smoothstep(0.5, 0.0, d);
  g = pow(g, 2.6) * uIntensity;
  gl_FragColor = vec4(uColor * g, g);
}
`;

export const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uSize;
attribute float aSeed;
varying float vAlpha;
void main(){
  vec3 p = position;
  float t = uTime * (0.12 + aSeed * 0.18);
  float c = cos(t), s = sin(t);
  p.xz = mat2(c, -s, s, c) * p.xz;
  p.y += sin(uTime * 0.6 + aSeed * 12.0) * 0.08;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.45 + aSeed * aSeed * 1.2) * (9.0 / -mv.z);
  vAlpha = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.4 + aSeed * 40.0));
  gl_Position = projectionMatrix * mv;
}
`;

export const particleFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(uColor, a * a * vAlpha * 0.7);
}
`;
