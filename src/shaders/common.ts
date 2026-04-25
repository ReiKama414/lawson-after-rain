export const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1,0)), u.x), mix(hash12(i + vec2(0,1)), hash12(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`

/** Lighting of rain-like particles from a small set of point lights (positions/colors in uniforms). */
export const RAIN_LIGHTS = /* glsl */ `
uniform vec3 uLPos[8];
uniform vec3 uLCol[8];
uniform vec3 uAmbient;
vec3 particleLight(vec3 p){
  vec3 L = uAmbient;
  for (int i = 0; i < 8; i++){
    vec3 d = uLPos[i] - p;
    float r2 = dot(d, d);
    L += uLCol[i] / (1.0 + r2 * 0.9);
  }
  return L;
}
`

/** Height of the first surface a drop hits at a given XZ (store roof, eaves, car). */
export const OCCLUDERS = /* glsl */ `
uniform vec4 uCarBox; // x0, z0, x1, z1 (w<0 => no car)
float floorAt(vec2 xz){
  float f = 0.0;
  if (xz.x > -7.35 && xz.x < 7.35 && xz.y > -10.35 && xz.y < 0.35) f = 3.95;
  else if (xz.x > -7.1 && xz.x < 7.1 && xz.y > 0.0 && xz.y < 1.25) f = 2.9;
  else if (xz.x > 7.0 && xz.x < 8.05 && xz.y > -10.1 && xz.y < 0.1) f = 2.9;
  if (uCarBox.z > uCarBox.x && xz.x > uCarBox.x && xz.x < uCarBox.z && xz.y > uCarBox.y && xz.y < uCarBox.w) f = max(f, 1.75);
  return f;
}
`
