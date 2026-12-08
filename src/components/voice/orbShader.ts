import { VoiceState } from '../../types/app';

export interface OrbStateParams {
  speed: number;
  wobble: number;
  lobes: number;
  swirl: number;
  halo: number;
  radiusScale: number;
  ringPulse: number;
  levitateAmp: number;
  coreColor: readonly [number, number, number];
  midColor: readonly [number, number, number];
  tealColor: readonly [number, number, number];
  haloColor: readonly [number, number, number];
}

// Normalized RGB tuples matching src/theme/tokens.ts navy & icy-teal palette
const NAVY_DEEP: readonly [number, number, number] = [0.047, 0.122, 0.247]; // #0C1F3F
const NAVY_MID: readonly [number, number, number] = [0.075, 0.169, 0.322]; // #132B52
const NAVY_TWILIGHT: readonly [number, number, number] = [0.106, 0.243, 0.451]; // #1B3E73
const TEAL_DEEP: readonly [number, number, number] = [0.169, 0.722, 0.769]; // #2BB8C4
const TEAL_GLOW: readonly [number, number, number] = [0.361, 0.882, 0.902]; // #5CE1E6
const TEAL_SOFT: readonly [number, number, number] = [0.549, 0.933, 0.949]; // #8CEEF2

export const ORB_STATE_CONFIGS: Record<VoiceState, OrbStateParams> = {
  idle: {
    speed: 0.68,
    wobble: 0.012,
    lobes: 2.0,
    swirl: 0.22,
    halo: 0.28,
    radiusScale: 0.96,
    ringPulse: 0.0,
    levitateAmp: 2.5,
    coreColor: NAVY_DEEP,
    midColor: NAVY_MID,
    tealColor: TEAL_GLOW,
    haloColor: TEAL_SOFT,
  },
  listening: {
    speed: 1.35,
    wobble: 0.022,
    lobes: 2.0,
    swirl: 0.35,
    halo: 0.56,
    radiusScale: 1.02,
    ringPulse: 1.0,
    levitateAmp: 2.0,
    coreColor: NAVY_MID,
    midColor: TEAL_DEEP,
    tealColor: TEAL_SOFT,
    haloColor: TEAL_GLOW,
  },
  thinking: {
    speed: 2.35,
    wobble: 0.018,
    lobes: 4.0,
    swirl: 1.35,
    halo: 0.42,
    radiusScale: 0.86,
    ringPulse: 0.0,
    levitateAmp: 8.5,
    coreColor: NAVY_DEEP,
    midColor: NAVY_TWILIGHT,
    tealColor: TEAL_SOFT,
    haloColor: TEAL_SOFT,
  },
  speaking: {
    speed: 1.75,
    wobble: 0.046,
    lobes: 3.0,
    swirl: 0.58,
    halo: 0.68,
    radiusScale: 1.07,
    ringPulse: 0.25,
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
  'u_radiusScale',
  'u_ringPulse',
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
uniform float u_radiusScale;
uniform float u_ringPulse;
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

  // Smooth organic globular liquid-wave deformation + FBM drift
  float waveA = sin(angle * u_lobes + t * 1.15);
  float waveB = cos(angle * max(2.0, u_lobes - 1.0) - t * 0.85);
  float harmonic = waveA * 0.55 + waveB * 0.45;
  float fbmDisp = fbm(uv * 2.6 + float2(cos(t * 0.42), sin(t * 0.52)) * 1.1) - 0.5;

  // Interactive press ripple deformation
  float2 rippleDelta = uv - u_rippleOrigin;
  float rippleDist = length(rippleDelta);
  float rippleWave = sin(rippleDist * 22.0 - (1.0 - u_ripple) * 13.0) * exp(-rippleDist * 5.0) * u_ripple * 0.032;

  float ampBoost = 1.0 + u_amplitude * 0.45;
  float baseRadius = (0.292 + sin(t * 0.85) * 0.009 + u_amplitude * 0.024) * u_radiusScale;
  float displacedRadius = baseRadius + (harmonic * u_wobble * 0.65 + fbmDisp * u_wobble * 0.85) * ampBoost + rippleWave;

  float dist = r - displacedRadius;

  // Smooth antialiasing & soft outer halo that fades strictly to 0 before canvas edge (no box clipping)
  float sphereMask = 1.0 - smoothstep(-0.012, 0.014, dist);
  float haloFalloff = exp(-max(dist, 0.0) * (17.0 - u_halo * 5.0));
  float edgeFade = 1.0 - smoothstep(0.38, 0.495, r);

  // Listening mode: concentric expanding acoustic sonar pulse ring in the outer halo
  float pulseWave = fract(u_time * 0.58);
  float ringRadius = displacedRadius + 0.018 + pulseWave * 0.15;
  float ringBand = exp(-pow((r - ringRadius) * 26.0, 2.0)) * (1.0 - pulseWave) * u_ringPulse * (1.0 - sphereMask);

  float haloAlpha = (haloFalloff * (0.24 + u_halo * 0.34 + u_amplitude * 0.14) + ringBand * 0.42) * edgeFade * (1.0 - sphereMask * 0.82);

  // Swirl internal plasma eddies + luminous vortex ribbons (prominent in Thinking state)
  float swirlAngle = angle + u_swirl * (1.8 - r * 3.4) * sin(t * 0.7 + r * 4.5);
  float2 swirlUv = float2(cos(swirlAngle), sin(swirlAngle)) * r * 4.2 + float2(t * 0.34, -t * 0.28);
  float eddy = fbm(swirlUv);
  float vortexRibbon = smoothstep(0.35, 0.95, sin(angle * 2.0 + r * 24.0 - t * 3.4 + eddy * 4.2) * 0.5 + 0.5);
  float swirlStrength = smoothstep(0.55, 1.35, u_swirl);

  // 3D depth shading: deep navy core slightly offset for lighting -> icy teal subsurface rim
  float litDist = length(uv - float2(0.028, 0.038));
  float edgeRatio = clamp(litDist / max(displacedRadius, 0.001), 0.0, 1.0);
  float3 interiorColor = mix(u_coreColor, u_midColor, smoothstep(0.05, 0.62, edgeRatio + (eddy - 0.5) * 0.34));

  // Drifting inner light lobes: two soft caustic glows that wander inside the
  // sphere so the core reads as luminous liquid glass rather than a flat dark ball.
  float rr = max(displacedRadius * displacedRadius, 0.0001);
  float2 l1 = float2(cos(t * 0.53), sin(t * 0.71)) * displacedRadius * 0.42;
  float2 l2 = float2(cos(t * 0.37 + 2.1), sin(t * 0.49 + 1.3)) * displacedRadius * 0.48;
  float2 d1 = uv - l1;
  float2 d2 = uv - l2;
  float glow1 = exp(-dot(d1, d1) / (rr * 0.16));
  float glow2 = exp(-dot(d2, d2) / (rr * 0.10));
  float lobeMix = clamp((glow1 * 0.42 + glow2 * 0.30) * (0.75 + u_amplitude * 1.6), 0.0, 0.62);
  interiorColor = mix(interiorColor, mix(u_midColor, u_tealColor, 0.6), lobeMix);

  // Subsurface scatter: light pooling in the lower hemisphere
  float subsurface = smoothstep(0.1, 1.0, uv.y / max(displacedRadius, 0.001)) * 0.32;
  interiorColor = mix(interiorColor, u_tealColor * 0.85, subsurface);
  float rimGlow = pow(clamp(r / max(displacedRadius, 0.001), 0.0, 1.0), 2.15) * (0.76 + u_amplitude * 0.34 + eddy * 0.28);
  interiorColor = mix(interiorColor, u_tealColor, clamp(rimGlow, 0.0, 0.94));
  interiorColor = mix(interiorColor, u_tealColor * 1.08, vortexRibbon * swirlStrength * 0.55 * (1.0 - edgeRatio * 0.35));

  // Crisp upper-left glass specular highlight
  float2 specOffset = uv - float2(-0.098, -0.108);
  float specular = exp(-dot(specOffset, specOffset) * 40.0) * (0.40 + u_halo * 0.16);
  // Thin fresnel rim line for glassy definition against the light canvas
  float fresnel = exp(-pow(dist * 90.0, 2.0)) * 0.22;
  interiorColor += float3(0.80, 0.97, 1.0) * fresnel;
  interiorColor += float3(0.88, 0.98, 1.0) * specular;

  float totalAlpha = clamp(sphereMask + haloAlpha, 0.0, 1.0);
  float3 finalRgb = mix(u_haloColor, interiorColor, sphereMask);

  // Premultiplied alpha output for Skia RuntimeEffect
  return half4(finalRgb * totalAlpha, totalAlpha);
}
`;
