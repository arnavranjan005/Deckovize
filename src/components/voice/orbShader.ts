import { VoiceState } from '../../types/app';

export interface OrbStateParams {
  speed: number;
  wobble: number;
  lobes: number;
  swirl: number;
  halo: number;
  levitateAmp: number;
  coreColor: readonly [number, number, number];
  midColor: readonly [number, number, number];
  tealColor: readonly [number, number, number];
  haloColor: readonly [number, number, number];
}

// Normalized RGB tuples matching src/theme/tokens.ts navy & icy-teal palette
const NAVY_DEEP: readonly [number, number, number] = [0.047, 0.122, 0.247]; // #0C1F3F
const NAVY_MID: readonly [number, number, number] = [0.075, 0.169, 0.322]; // #132B52
const TEAL_DEEP: readonly [number, number, number] = [0.169, 0.722, 0.769]; // #2BB8C4
const TEAL_GLOW: readonly [number, number, number] = [0.361, 0.882, 0.902]; // #5CE1E6
const TEAL_SOFT: readonly [number, number, number] = [0.549, 0.933, 0.949]; // #8CEEF2

export const ORB_STATE_CONFIGS: Record<VoiceState, OrbStateParams> = {
  idle: {
    speed: 0.72,
    wobble: 0.036,
    lobes: 3.0,
    swirl: 0.24,
    halo: 0.28,
    levitateAmp: 2.5,
    coreColor: NAVY_DEEP,
    midColor: NAVY_MID,
    tealColor: TEAL_GLOW,
    haloColor: TEAL_SOFT,
  },
  listening: {
    speed: 1.55,
    wobble: 0.088,
    lobes: 4.0,
    swirl: 0.46,
    halo: 0.50,
    levitateAmp: 3.5,
    coreColor: NAVY_DEEP,
    midColor: TEAL_DEEP,
    tealColor: TEAL_SOFT,
    haloColor: TEAL_GLOW,
  },
  thinking: {
    speed: 2.15,
    wobble: 0.064,
    lobes: 5.0,
    swirl: 0.96,
    halo: 0.42,
    levitateAmp: 6.5,
    coreColor: NAVY_MID,
    midColor: TEAL_DEEP,
    tealColor: TEAL_SOFT,
    haloColor: TEAL_SOFT,
  },
  speaking: {
    speed: 1.85,
    wobble: 0.132,
    lobes: 6.0,
    swirl: 0.58,
    halo: 0.62,
    levitateAmp: 4.5,
    coreColor: NAVY_DEEP,
    midColor: NAVY_MID,
    tealColor: TEAL_SOFT,
    haloColor: TEAL_GLOW,
  },
};

export const ORB_SHADER_UNIFORMS = [
  'u_resolution',
  'u_time',
  'u_speed',
  'u_wobble',
  'u_lobes',
  'u_swirl',
  'u_halo',
  'u_amplitude',
  'u_ripple',
  'u_rippleOrigin',
  'u_coreColor',
  'u_midColor',
  'u_tealColor',
  'u_haloColor',
] as const;

/**
 * SkSL fragment shader for the living globular voice orb.
 * Outputs premultiplied alpha RGBA so soft icy-teal halos blend cleanly over
 * Deckoviz's warm porcelain light-mode canvas.
 */
export const ORB_SKSL = `
uniform float2 u_resolution;
uniform float u_time;
uniform float u_speed;
uniform float u_wobble;
uniform float u_lobes;
uniform float u_swirl;
uniform float u_halo;
uniform float u_amplitude;
uniform float u_ripple;
uniform float2 u_rippleOrigin;
uniform float3 u_coreColor;
uniform float3 u_midColor;
uniform float3 u_tealColor;
uniform float3 u_haloColor;

float hash21(float2 p) {
  p = fract(p * float2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + float2(1.0, 0.0));
  float c = hash21(i + float2(0.0, 1.0));
  float d = hash21(i + float2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(float2 p) {
  float val = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 3; i++) {
    val += amp * noise2D(p);
    p = p * 2.04 + float2(1.7, 9.2);
    amp *= 0.5;
  }
  return val;
}

half4 main(float2 fragCoord) {
  float minDim = max(min(u_resolution.x, u_resolution.y), 1.0);
  float2 uv = (fragCoord - 0.5 * u_resolution) / minDim;

  float t = u_time * u_speed;
  float r = length(uv);
  float angle = atan(uv.y, uv.x);

  // Organic multi-lobe harmonic deformation + FBM drift
  float harmonic = sin(angle * u_lobes + t * 1.4) * cos(angle * (u_lobes - 1.0) - t * 0.9);
  float fbmDisp = fbm(uv * 3.1 + float2(cos(t * 0.45), sin(t * 0.55)) * 1.2) - 0.5;

  // Interactive press ripple deformation
  float2 rippleDelta = uv - u_rippleOrigin;
  float rippleDist = length(rippleDelta);
  float rippleWave = sin(rippleDist * 24.0 - (1.0 - u_ripple) * 14.0) * exp(-rippleDist * 4.5) * u_ripple * 0.045;

  float ampBoost = 1.0 + u_amplitude * 0.48;
  float baseRadius = 0.305 + sin(t * 0.85) * 0.012 + u_amplitude * 0.025;
  float displacedRadius = baseRadius + (harmonic * u_wobble * 0.55 + fbmDisp * u_wobble * 0.9) * ampBoost + rippleWave;

  float dist = r - displacedRadius;

  // Smooth antialiasing & soft outer halo
  float sphereMask = 1.0 - smoothstep(-0.014, 0.016, dist);
  float haloFalloff = exp(-max(dist, 0.0) * (9.5 - u_halo * 5.0));
  float haloAlpha = haloFalloff * (0.28 + u_halo * 0.38 + u_amplitude * 0.16) * (1.0 - sphereMask * 0.75);

  // Swirl internal plasma eddies inside the orb
  float swirlAngle = angle + u_swirl * (1.8 - r * 3.2) * sin(t * 0.65 + r * 4.0);
  float2 swirlUv = float2(cos(swirlAngle), sin(swirlAngle)) * r * 3.6 + float2(t * 0.32, -t * 0.28);
  float eddy = fbm(swirlUv);

  // Depth shading: deep navy core -> icy teal subsurface rim
  float edgeRatio = clamp(r / max(displacedRadius, 0.001), 0.0, 1.0);
  float3 interiorColor = mix(u_coreColor, u_midColor, smoothstep(0.15, 0.78, edgeRatio + (eddy - 0.5) * 0.38));
  float rimGlow = pow(edgeRatio, 2.35) * (0.72 + u_amplitude * 0.35 + eddy * 0.3);
  interiorColor = mix(interiorColor, u_tealColor, clamp(rimGlow, 0.0, 0.92));

  // Crisp upper-left glass specular highlight
  float2 specOffset = uv - float2(-0.095, -0.105);
  float specular = exp(-dot(specOffset, specOffset) * 34.0) * (0.36 + u_halo * 0.18);
  interiorColor += float3(0.86, 0.97, 0.99) * specular;

  float totalAlpha = clamp(sphereMask + haloAlpha, 0.0, 1.0);
  float3 finalRgb = mix(u_haloColor, interiorColor, sphereMask);

  // Premultiplied alpha output for Skia RuntimeEffect
  return half4(finalRgb * totalAlpha, totalAlpha);
}
`;
