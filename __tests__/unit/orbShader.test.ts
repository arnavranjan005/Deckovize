import {
  ORB_SHADER_UNIFORMS,
  ORB_SKSL,
  ORB_STATE_CONFIGS,
} from '../../src/components/voice/orbShader';
import { VoiceState } from '../../src/types/app';

const ALL_STATES: VoiceState[] = ['idle', 'listening', 'thinking', 'speaking'];

describe('orbShader (Phase 3 SkSL & Choreography Config)', () => {
  it('defines distinct choreography configs for all 4 VoiceStates', () => {
    for (const state of ALL_STATES) {
      const cfg = ORB_STATE_CONFIGS[state];
      expect(cfg).toBeDefined();
      expect(cfg.speed).toBeGreaterThan(0);
      expect(cfg.wobble).toBeGreaterThan(0);
      expect(cfg.lobes).toBeGreaterThanOrEqual(2);
      expect(cfg.swirl).toBeGreaterThanOrEqual(0);
      expect(cfg.halo).toBeGreaterThan(0);
      expect(cfg.coreColor).toHaveLength(3);
      expect(cfg.midColor).toHaveLength(3);
      expect(cfg.tealColor).toHaveLength(3);
      expect(cfg.haloColor).toHaveLength(3);
    }

    // Idle should be calmer/slower than listening/thinking/speaking
    expect(ORB_STATE_CONFIGS.idle.speed).toBeLessThan(
      ORB_STATE_CONFIGS.listening.speed
    );
    expect(ORB_STATE_CONFIGS.idle.wobble).toBeLessThan(
      ORB_STATE_CONFIGS.speaking.wobble
    );

    // Thinking should be tighter with stronger internal swirl, whereas Listening pulses outward
    expect(ORB_STATE_CONFIGS.thinking.swirl).toBeGreaterThan(
      ORB_STATE_CONFIGS.idle.swirl
    );
    expect(ORB_STATE_CONFIGS.thinking.swirl).toBeGreaterThan(
      ORB_STATE_CONFIGS.listening.swirl
    );
    expect(ORB_STATE_CONFIGS.thinking.radiusScale).toBeLessThan(
      ORB_STATE_CONFIGS.listening.radiusScale
    );
    expect(ORB_STATE_CONFIGS.listening.ringPulse).toBeGreaterThan(
      ORB_STATE_CONFIGS.thinking.ringPulse
    );
  });

  it('declares every expected uniform and SkSL main entrypoint in ORB_SKSL', () => {
    for (const uniform of ORB_SHADER_UNIFORMS) {
      expect(ORB_SKSL).toContain(uniform);
    }
    expect(ORB_SKSL).toContain('half4 main(float2 fragCoord)');
  });
});
