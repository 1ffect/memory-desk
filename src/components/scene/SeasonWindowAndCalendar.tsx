import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { createFlipDigitTexture, createRng, createSoftParticleTexture } from '../../utils/proceduralTextures';
import { getSimDelta, getSimTime, simClock } from '../../utils/simClock';
import { getSeasonWeights, getStoryBeats, type SeasonOverride } from '../../utils/timeline';

interface SeasonWindowAndCalendarProps {
  progressRef: React.MutableRefObject<number>;
  seasonOverride: SeasonOverride;
  onSelectCalendar: () => void;
}

interface FireworkRocket {
  cycleOffset: number;
  period: number;
  launchX: number;
  burstX: number;
  burstY: number;
  burstZ: number;
  colorA: THREE.Color;
  colorB: THREE.Color;
  dirs: Float32Array;
  speeds: Float32Array;
}

const SPARKS_PER_BURST = 58;
const TRAIL_SEGMENTS = 5;
const NUM_ROCKETS = 6;

/**
 * Object 7:
 * 1) Grand walnut-framed studio window with 4-season gradient sky shader, seasonal window light,
 *    3D Sakura petals (Spring), glowing Fireflies (Summer), tumbling Maple leaves (Autumn),
 *    falling Snow (Winter), and multi-wave 3D particle Fireworks with trails & gravity (Finale).
 * 2) Retro Mechanical Split-Flap Desk Calendar displaying "2026" and crisply flipping to glowing "2027".
 */
const COLOR_SPRING = new THREE.Color('#ffc4b0');
const COLOR_SUMMER = new THREE.Color('#7aaeff');
const COLOR_AUTUMN = new THREE.Color('#ffad59');
const COLOR_WINTER = new THREE.Color('#cbe2ff');

export const SeasonWindowAndCalendar: React.FC<SeasonWindowAndCalendarProps> = React.memo(({
  progressRef,
  seasonOverride,
  onSelectCalendar,
}) => {
  const windowLightRef = useRef<THREE.DirectionalLight>(null);
  const fireworkLightRef = useRef<THREE.PointLight>(null);

  const petalsRef = useRef<THREE.InstancedMesh>(null);
  const mapleRef = useRef<THREE.InstancedMesh>(null);
  const firefliesRef = useRef<THREE.Points>(null);
  const snowRef = useRef<THREE.Points>(null);
  const fireworksRef = useRef<THREE.Points>(null);

  // Flip calendar refs
  const flapGroupRef = useRef<THREE.Group>(null);
  const glow2027LightRef = useRef<THREE.PointLight>(null);
  const digit7TopMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const digit7BotMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const softTex = useMemo(() => createSoftParticleTexture('#ffffff'), []);

  // === 1. CUSTOM GLSL 4-SEASON SKY SHADER (Spring blush -> Summer indigo -> Autumn amber -> Winter moon-blue) ===
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpring: { value: 1 },
        uSummer: { value: 0 },
        uAutumn: { value: 0 },
        uWinter: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSpring;
        uniform float uSummer;
        uniform float uAutumn;
        uniform float uWinter;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          float y = clamp(vUv.y, 0.0, 1.0);

          // Spring: warm blush-pink twilight
          vec3 spBot = vec3(0.95, 0.66, 0.61);
          vec3 spMid = vec3(0.49, 0.36, 0.52);
          vec3 spTop = vec3(0.14, 0.13, 0.24);
          vec3 springCol = mix(mix(spBot, spMid, smoothstep(0.08, 0.52, y)), spTop, smoothstep(0.45, 0.96, y));

          // Summer: deep cobalt-indigo summer night
          vec3 suBot = vec3(0.12, 0.24, 0.44);
          vec3 suMid = vec3(0.06, 0.12, 0.26);
          vec3 suTop = vec3(0.02, 0.04, 0.11);
          vec3 summerCol = mix(mix(suBot, suMid, smoothstep(0.08, 0.48, y)), suTop, smoothstep(0.42, 0.95, y));

          // Autumn: golden amber late-afternoon dusk
          vec3 auBot = vec3(0.95, 0.59, 0.27);
          vec3 auMid = vec3(0.62, 0.29, 0.20);
          vec3 auTop = vec3(0.17, 0.10, 0.15);
          vec3 autumnCol = mix(mix(auBot, auMid, smoothstep(0.08, 0.5, y)), auTop, smoothstep(0.45, 0.96, y));

          // Winter: crisp moonlit blue-silver night
          vec3 wiBot = vec3(0.24, 0.34, 0.49);
          vec3 wiMid = vec3(0.09, 0.14, 0.24);
          vec3 wiTop = vec3(0.03, 0.05, 0.11);
          vec3 winterCol = mix(mix(wiBot, wiMid, smoothstep(0.08, 0.48, y)), wiTop, smoothstep(0.44, 0.96, y));

          vec3 col = springCol * uSpring + summerCol * uSummer + autumnCol * uAutumn + winterCol * uWinter;

          // Subtle twinkling starfield in Summer & Winter
          float nightWeight = uSummer * 0.95 + uWinter * 0.85 + uSpring * 0.18;
          if (nightWeight > 0.02 && y > 0.28) {
            vec2 grid = floor(vUv * vec2(110.0, 75.0));
            vec2 gv = fract(vUv * vec2(110.0, 75.0)) - 0.5;
            float rnd = hash21(grid);
            if (rnd > 0.962) {
              float dist = length(gv);
              float twinkle = 0.55 + 0.45 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 60.0);
              float star = smoothstep(0.26, 0.02, dist) * twinkle * nightWeight * smoothstep(0.28, 0.55, y);
              col += vec3(0.92, 0.96, 1.0) * star * 1.15;
            }
          }

          // Pale glowing moon disc in Winter / Summer
          vec2 moonPos = vec2(0.72, 0.76);
          float md = length((vUv - moonPos) * vec2(1.4, 1.0));
          float moonDisc = smoothstep(0.058, 0.045, md);
          float moonHalo = exp(-md * 9.0) * 0.38;
          float moonVis = uWinter * 0.92 + uSummer * 0.42;
          col += vec3(0.86, 0.93, 1.0) * (moonDisc * 0.95 + moonHalo) * moonVis;

          // Distant soft city/mountain silhouette along very bottom horizon
          float horizonH = 0.16 + 0.035 * sin(vUv.x * 11.0 + 0.8) + 0.018 * cos(vUv.x * 29.0);
          float sil = 1.0 - smoothstep(horizonH - 0.012, horizonH + 0.012, y);
          vec3 silCol = mix(vec3(0.06, 0.05, 0.08), vec3(0.04, 0.06, 0.10), uWinter + uSummer);
          col = mix(col, silCol, sil * 0.88);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  // === 2. SEASONAL 3D PARTICLE GEOMETRIES & SEEDS ===
  const { petalGeo, mapleGeo } = useMemo(() => {
    // Curved cherry blossom petal
    const pShape = new THREE.Shape();
    pShape.moveTo(0, -0.025);
    pShape.bezierCurveTo(0.024, -0.012, 0.026, 0.018, 0.006, 0.03);
    pShape.lineTo(0, 0.02);
    pShape.lineTo(-0.006, 0.03);
    pShape.bezierCurveTo(-0.026, 0.018, -0.024, -0.012, 0, -0.025);
    const pg = new THREE.ShapeGeometry(pShape, 8);

    // Classic 5-pointed maple leaf silhouette
    const mShape = new THREE.Shape();
    mShape.moveTo(0, -0.045);
    mShape.lineTo(0.012, -0.025);
    mShape.lineTo(0.045, -0.032);
    mShape.lineTo(0.028, -0.006);
    mShape.lineTo(0.055, 0.016);
    mShape.lineTo(0.022, 0.02);
    mShape.lineTo(0.026, 0.046);
    mShape.lineTo(0.008, 0.036);
    mShape.lineTo(0.0, 0.062);
    mShape.lineTo(-0.008, 0.036);
    mShape.lineTo(-0.026, 0.046);
    mShape.lineTo(-0.022, 0.02);
    mShape.lineTo(-0.055, 0.016);
    mShape.lineTo(-0.028, -0.006);
    mShape.lineTo(-0.045, -0.032);
    mShape.lineTo(-0.012, -0.025);
    mShape.closePath();
    const mg = new THREE.ShapeGeometry(mShape, 4);

    return { petalGeo: pg, mapleGeo: mg };
  }, []);

  const petalSeeds = useMemo(() => {
    const rand = createRng(3101);
    return Array.from({ length: 65 }, () => ({
      x: -3.2 + rand() * 3.4,
      y: -0.2 + rand() * 3.1,
      z: -1.45 - rand() * 2.4,
      speedY: 0.16 + rand() * 0.18,
      driftX: 0.14 + rand() * 0.18,
      phase: rand() * Math.PI * 2,
      scale: 0.8 + rand() * 0.75,
    }));
  }, []);

  const mapleSeeds = useMemo(() => {
    const rand = createRng(3103);
    const colors = [new THREE.Color('#e26d35'), new THREE.Color('#f0a841'), new THREE.Color('#c8442f'), new THREE.Color('#f4c45c')];
    return Array.from({ length: 52 }, () => ({
      x: -3.2 + rand() * 3.4,
      y: -0.2 + rand() * 3.2,
      z: -1.5 - rand() * 2.5,
      speedY: 0.18 + rand() * 0.18,
      driftX: 0.08 + rand() * 0.16,
      phase: rand() * Math.PI * 2,
      scale: 0.9 + rand() * 0.85,
      color: colors[Math.floor(rand() * colors.length)],
    }));
  }, []);

  const fireflyData = useMemo(() => {
    const count = 48;
    const positions = new Float32Array(count * 3);
    const base = new Float32Array(count * 3);
    const phases = new Float32Array(count * 2);
    const rand = createRng(3102);
    for (let i = 0; i < count; i++) {
      base[i * 3] = -3.0 + rand() * 3.1;
      base[i * 3 + 1] = 0.05 + rand() * 2.45;
      base[i * 3 + 2] = -1.5 - rand() * 2.8;
      positions[i * 3] = base[i * 3];
      positions[i * 3 + 1] = base[i * 3 + 1];
      positions[i * 3 + 2] = base[i * 3 + 2];
      phases[i * 2] = rand() * Math.PI * 2;
      phases[i * 2 + 1] = 0.4 + rand() * 0.7;
    }
    return { count, positions, base, phases };
  }, []);

  const snowData = useMemo(() => {
    const count = 170;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const rand = createRng(3104);
    for (let i = 0; i < count; i++) {
      seeds[i * 4] = -3.3 + rand() * 3.7; // x
      seeds[i * 4 + 1] = rand() * 3.3; // y offset
      seeds[i * 4 + 2] = -1.4 - rand() * 3.2; // z
      seeds[i * 4 + 3] = 0.14 + rand() * 0.15; // gentle winter snowfall speed
      positions[i * 3] = seeds[i * 4];
      positions[i * 3 + 1] = seeds[i * 4 + 1];
      positions[i * 3 + 2] = seeds[i * 4 + 2];
    }
    return { count, positions, seeds };
  }, []);

  // === 3. MULTI-WAVE 3D PARTICLE FIREWORKS WITH TRAILS & GRAVITY ===
  const fireworkSystem = useMemo(() => {
    const rand = createRng(202701);
    const palettes: Array<[string, string]> = [
      ['#ffcf70', '#ff7b54'], // molten gold -> warm coral
      ['#ffeaa7', '#ff9ff3'], // champagne gold -> rose pink
      ['#74b9ff', '#ffeaa7'], // ice sky blue -> warm star gold
      ['#ff9f43', '#ff6b6b'], // amber burst -> crimson trail
      ['#a29bfe', '#f8efba'], // lavender star -> ivory glow
      ['#ffd369', '#55efc4'], // gold willow -> emerald tips
    ];

    const rockets: FireworkRocket[] = [];
    for (let r = 0; r < NUM_ROCKETS; r++) {
      const dirs = new Float32Array(SPARKS_PER_BURST * 3);
      const speeds = new Float32Array(SPARKS_PER_BURST);
      for (let s = 0; s < SPARKS_PER_BURST; s++) {
        // Fibonacci-like jittered spherical burst shell
        const u = rand() * 2 - 1;
        const theta = rand() * Math.PI * 2;
        const rad = Math.sqrt(Math.max(0, 1 - u * u));
        dirs[s * 3] = rad * Math.cos(theta);
        dirs[s * 3 + 1] = u;
        dirs[s * 3 + 2] = rad * Math.sin(theta) * 0.65;
        speeds[s] = 0.65 + rand() * 0.72;
      }

      const [cA, cB] = palettes[r % palettes.length];
      const bx = -2.55 + (r / (NUM_ROCKETS - 1)) * 1.95 + (rand() - 0.5) * 0.22;
      rockets.push({
        cycleOffset: r * 0.85,
        period: 4.1 + (r % 3) * 0.65,
        launchX: bx + (rand() - 0.5) * 0.22,
        burstX: bx,
        burstY: 1.15 + (r % 3) * 0.42 + rand() * 0.22,
        burstZ: -4.2 - (r % 2) * 1.15,
        colorA: new THREE.Color(cA),
        colorB: new THREE.Color(cB),
        dirs,
        speeds,
      });
    }

    const totalPoints = NUM_ROCKETS * (SPARKS_PER_BURST * TRAIL_SEGMENTS + 8);
    const positions = new Float32Array(totalPoints * 3);
    const colors = new Float32Array(totalPoints * 3);
    return { rockets, positions, colors, totalPoints };
  }, []);

  // === 4. SPLIT-FLAP MECHANICAL CALENDAR TEXTURES (2 0 2 6 -> 2 0 2 7) ===
  const flipTextures = useMemo(() => {
    return {
      d2: createFlipDigitTexture('2', 'full', false),
      d0: createFlipDigitTexture('0', 'full', false),
      d6Top: createFlipDigitTexture('6', 'top', false),
      d6Bot: createFlipDigitTexture('6', 'bottom', false),
      d7Top: createFlipDigitTexture('7', 'top', true),
      d7Bot: createFlipDigitTexture('7', 'bottom', true),
    };
  }, []);

  // Apply maple colors once mounted
  useEffect(() => {
    if (mapleRef.current) {
      mapleSeeds.forEach((m, idx) => {
        mapleRef.current!.setColorAt(idx, m.color);
      });
      if (mapleRef.current.instanceColor) mapleRef.current.instanceColor.needsUpdate = true;
    }
  }, [mapleSeeds]);

  useEffect(() => {
    return () => {
      softTex.dispose();
      skyMaterial.dispose();
      petalGeo.dispose();
      mapleGeo.dispose();
      Object.values(flipTextures).forEach((t) => t.dispose());
    };
  }, [softTex, skyMaterial, petalGeo, mapleGeo, flipTextures]);

  // Smooth internal season state & scratch colors (zero per-frame allocations)
  const currentWeightsRef = useRef({ spring: 1, summer: 0, autumn: 0, winter: 0 });
  const flashColScratch = useMemo(() => new THREE.Color(0, 0, 0), []);

  useFrame((state, rawDelta) => {
    const t = getSimTime(state.clock.elapsedTime);
    const delta = getSimDelta(rawDelta);
    const progress = progressRef.current;
    const targetW = getSeasonWeights(progress, seasonOverride);
    const cw = currentWeightsRef.current;
    if (simClock.offlineActive) {
      cw.spring = targetW.spring;
      cw.summer = targetW.summer;
      cw.autumn = targetW.autumn;
      cw.winter = targetW.winter;
    } else {
      const lerpRate = Math.min(1, delta * 3.8);
      cw.spring = THREE.MathUtils.lerp(cw.spring, targetW.spring, lerpRate);
      cw.summer = THREE.MathUtils.lerp(cw.summer, targetW.summer, lerpRate);
      cw.autumn = THREE.MathUtils.lerp(cw.autumn, targetW.autumn, lerpRate);
      cw.winter = THREE.MathUtils.lerp(cw.winter, targetW.winter, lerpRate);
    }

    // Update sky shader uniforms
    skyMaterial.uniforms.uTime.value = t;
    skyMaterial.uniforms.uSpring.value = cw.spring;
    skyMaterial.uniforms.uSummer.value = cw.summer;
    skyMaterial.uniforms.uAutumn.value = cw.autumn;
    skyMaterial.uniforms.uWinter.value = cw.winter;

    // Update window directional light color & intensity by season
    if (windowLightRef.current) {
      windowLightRef.current.color.setRGB(
        COLOR_SPRING.r * cw.spring + COLOR_SUMMER.r * cw.summer + COLOR_AUTUMN.r * cw.autumn + COLOR_WINTER.r * cw.winter,
        COLOR_SPRING.g * cw.spring + COLOR_SUMMER.g * cw.summer + COLOR_AUTUMN.g * cw.autumn + COLOR_WINTER.g * cw.winter,
        COLOR_SPRING.b * cw.spring + COLOR_SUMMER.b * cw.summer + COLOR_AUTUMN.b * cw.autumn + COLOR_WINTER.b * cw.winter,
      );
      windowLightRef.current.intensity =
        cw.spring * 1.35 + cw.summer * 0.92 + cw.autumn * 1.55 + cw.winter * 1.18;
    }

    // Spring Sakura Petals
    if (petalsRef.current) {
      petalsRef.current.visible = cw.spring > 0.02;
      if (petalsRef.current.visible) {
        const sScale = Math.min(1, cw.spring * 1.35);
        petalSeeds.forEach((p, i) => {
          const y = ((p.y - t * p.speedY) % 3.2 + 3.2) % 3.2 - 0.25;
          const x = ((p.x + t * p.driftX + Math.sin(t * 1.2 + p.phase) * 0.2) + 3.4) % 3.6 - 3.4;
          dummy.position.set(x, y, p.z);
          dummy.rotation.set(t * 1.1 + p.phase, t * 1.4 - p.phase, Math.sin(t + p.phase) * 0.8);
          dummy.scale.setScalar(p.scale * sScale);
          dummy.updateMatrix();
          petalsRef.current!.setMatrixAt(i, dummy.matrix);
        });
        petalsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Autumn Maple Leaves
    if (mapleRef.current) {
      mapleRef.current.visible = cw.autumn > 0.02;
      if (mapleRef.current.visible) {
        const sScale = Math.min(1, cw.autumn * 1.35);
        mapleSeeds.forEach((m, i) => {
          const y = ((m.y - t * m.speedY) % 3.3 + 3.3) % 3.3 - 0.25;
          const x = ((m.x + t * m.driftX + Math.sin(t * 0.9 + m.phase) * 0.26) + 3.4) % 3.6 - 3.4;
          dummy.position.set(x, y, m.z);
          dummy.rotation.set(t * 0.85 + m.phase, t * 1.15 + m.phase * 0.7, Math.cos(t * 1.3 + m.phase) * 0.9);
          dummy.scale.setScalar(m.scale * sScale);
          dummy.updateMatrix();
          mapleRef.current!.setMatrixAt(i, dummy.matrix);
        });
        mapleRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Summer Fireflies
    if (firefliesRef.current) {
      firefliesRef.current.visible = cw.summer > 0.02;
      if (firefliesRef.current.visible) {
        const mat = firefliesRef.current.material as THREE.PointsMaterial;
        mat.opacity = cw.summer * (0.72 + Math.sin(t * 2.4) * 0.18);
        const attr = firefliesRef.current.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < fireflyData.count; i++) {
          const ph = fireflyData.phases[i * 2];
          const sp = fireflyData.phases[i * 2 + 1];
          arr[i * 3] = fireflyData.base[i * 3] + Math.sin(t * sp + ph) * 0.24;
          arr[i * 3 + 1] = fireflyData.base[i * 3 + 1] + Math.cos(t * sp * 0.8 + ph) * 0.16;
          arr[i * 3 + 2] = fireflyData.base[i * 3 + 2] + Math.sin(t * sp * 0.6 - ph) * 0.14;
        }
        attr.needsUpdate = true;
      }
    }

    // Winter Snowflakes
    if (snowRef.current) {
      snowRef.current.visible = cw.winter > 0.02;
      if (snowRef.current.visible) {
        const mat = snowRef.current.material as THREE.PointsMaterial;
        mat.opacity = cw.winter * 0.84;
        const attr = snowRef.current.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < snowData.count; i++) {
          const bx = snowData.seeds[i * 4];
          const by = snowData.seeds[i * 4 + 1];
          const bz = snowData.seeds[i * 4 + 2];
          const sp = snowData.seeds[i * 4 + 3];
          const y = ((by - t * sp) % 3.3 + 3.3) % 3.3 - 0.25;
          arr[i * 3] = bx + Math.sin(t * 0.8 + i) * 0.12;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = bz;
        }
        attr.needsUpdate = true;
      }
    }

    // === 3D PARTICLE FIREWORKS (Finale OR Winter preview at cover/end) ===
    const beats = getStoryBeats(progress);
    const fwPower = Math.max(beats.fireworksIntensity, seasonOverride === 'winter' ? 0.85 : 0);

    if (fireworksRef.current) {
      fireworksRef.current.visible = fwPower > 0.02;
      let flashAccum = 0;
      const flashCol = flashColScratch.setRGB(0, 0, 0);

      if (fireworksRef.current.visible) {
        const posAttr = fireworksRef.current.geometry.attributes.position as THREE.BufferAttribute;
        const colAttr = fireworksRef.current.geometry.attributes.color as THREE.BufferAttribute;
        const pArr = posAttr.array as Float32Array;
        const cArr = colAttr.array as Float32Array;

        let cursor = 0;
        const gravity = 0.34;

        for (let r = 0; r < fireworkSystem.rockets.length; r++) {
          const rk = fireworkSystem.rockets[r];
          const localTime = (t + rk.cycleOffset) % rk.period;
          const ascentDur = 0.88;
          const burstDur = rk.period - ascentDur;

          if (localTime < ascentDur) {
            // Rising luminous rocket trail (8 points)
            const u = localTime / ascentDur;
            const easeU = 1 - Math.pow(1 - u, 2.2);
            for (let k = 0; k < 8; k++) {
              const lag = Math.max(0, easeU - k * 0.045);
              pArr[cursor * 3] = THREE.MathUtils.lerp(rk.launchX, rk.burstX, lag);
              pArr[cursor * 3 + 1] = THREE.MathUtils.lerp(-0.3, rk.burstY, lag);
              pArr[cursor * 3 + 2] = rk.burstZ;
              const fade = (1 - k / 8) * fwPower * 1.4;
              cArr[cursor * 3] = rk.colorA.r * fade;
              cArr[cursor * 3 + 1] = rk.colorA.g * fade;
              cArr[cursor * 3 + 2] = rk.colorA.b * fade;
              cursor++;
            }
            // Hide burst particles while ascending
            const skipCount = SPARKS_PER_BURST * TRAIL_SEGMENTS;
            for (let s = 0; s < skipCount; s++) {
              pArr[cursor * 3] = 0;
              pArr[cursor * 3 + 1] = -20;
              pArr[cursor * 3 + 2] = -20;
              cArr[cursor * 3] = 0;
              cArr[cursor * 3 + 1] = 0;
              cArr[cursor * 3 + 2] = 0;
              cursor++;
            }
          } else {
            // Hide ascending rocket points
            for (let k = 0; k < 8; k++) {
              pArr[cursor * 3] = 0;
              pArr[cursor * 3 + 1] = -20;
              pArr[cursor * 3 + 2] = -20;
              cArr[cursor * 3] = 0;
              cArr[cursor * 3 + 1] = 0;
              cArr[cursor * 3 + 2] = 0;
              cursor++;
            }

            const age = localTime - ascentDur;
            const normAge = Math.min(1, age / burstDur);
            const fadeBase = Math.pow(Math.max(0, 1 - normAge), 1.55) * fwPower;

            // Gentle warm flash bounce on window & desk right at burst explosion
            const burstFlash = Math.exp(-age * 2.8) * fwPower;
            flashAccum += burstFlash;
            flashCol.r += rk.colorA.r * burstFlash;
            flashCol.g += rk.colorA.g * burstFlash;
            flashCol.b += rk.colorA.b * burstFlash;

            for (let s = 0; s < SPARKS_PER_BURST; s++) {
              const dx = rk.dirs[s * 3];
              const dy = rk.dirs[s * 3 + 1];
              const dz = rk.dirs[s * 3 + 2];
              const spd = rk.speeds[s] * 0.82;
              const twinkle = 0.8 + 0.2 * Math.sin(t * 7.5 + s * 2.7 + r);

              for (let tr = 0; tr < TRAIL_SEGMENTS; tr++) {
                const sampleAge = Math.max(0, age - tr * 0.055);
                // Smooth graceful drag + slow willow gravity arc
                const drag = (1 - Math.exp(-sampleAge * 1.45)) / 1.45;
                const px = rk.burstX + dx * spd * drag;
                const py = rk.burstY + dy * spd * drag - 0.5 * gravity * sampleAge * sampleAge;
                const pz = rk.burstZ + dz * spd * drag;

                const trailFade = Math.pow(1 - tr / TRAIL_SEGMENTS, 1.35);
                const intensity = fadeBase * trailFade * twinkle * 1.95;

                pArr[cursor * 3] = px;
                pArr[cursor * 3 + 1] = py;
                pArr[cursor * 3 + 2] = pz;

                const mixT = Math.min(1, normAge * 1.2 + tr * 0.14);
                const cr = THREE.MathUtils.lerp(rk.colorA.r, rk.colorB.r, mixT);
                const cg = THREE.MathUtils.lerp(rk.colorA.g, rk.colorB.g, mixT);
                const cb = THREE.MathUtils.lerp(rk.colorA.b, rk.colorB.b, mixT);

                cArr[cursor * 3] = cr * intensity;
                cArr[cursor * 3 + 1] = cg * intensity;
                cArr[cursor * 3 + 2] = cb * intensity;
                cursor++;
              }
            }
          }
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }

      if (fireworkLightRef.current) {
        const fwLightInt = Math.min(3.2, flashAccum * 2.4);
        fireworkLightRef.current.visible = fwLightInt > 0.015;
        fireworkLightRef.current.intensity = fwLightInt;
        if (flashAccum > 0.01) {
          fireworkLightRef.current.color.copy(flashCol).multiplyScalar(1 / flashAccum);
        }
      }
    }

    // === 5. MECHANICAL SPLIT-FLAP CALENDAR ANIMATION (2026 -> glowing 2027) ===
    const flip = beats.calendarFlip;
    if (flapGroupRef.current) {
      // Crisp mechanical fall with slight clack bounce at landing
      const angle =
        flip < 0.88
          ? (flip / 0.88) * Math.PI
          : Math.PI - Math.sin(((flip - 0.88) / 0.12) * Math.PI) * 0.08;
      flapGroupRef.current.rotation.x = angle;
    }
    const glowIntensity = Math.max(0, (flip - 0.55) / 0.45);
    if (glow2027LightRef.current) {
      glow2027LightRef.current.visible = glowIntensity > 0.01;
      glow2027LightRef.current.intensity = glowIntensity * 0.65;
    }
    if (digit7TopMatRef.current) {
      digit7TopMatRef.current.emissiveIntensity = glowIntensity * 1.15;
    }
    if (digit7BotMatRef.current) {
      digit7BotMatRef.current.emissiveIntensity = glowIntensity * 1.15;
    }
  });

  // Curved brass stand feet for the flip calendar
  const calendarKnobGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.014, 0),
      new THREE.Vector2(0.016, 0.008),
      new THREE.Vector2(0.014, 0.016),
      new THREE.Vector2(0.007, 0.018),
      new THREE.Vector2(0, 0.018),
    ];
    return new THREE.LatheGeometry(pts, 20);
  }, []);

  useEffect(() => {
    return () => calendarKnobGeo.dispose();
  }, [calendarKnobGeo]);

  const tileW = 0.068;
  const tileH = 0.092;

  return (
    <group name="season-window-and-calendar">
      {/* === STUDIO WINDOW FRAME (Left Back Wall Opening: x ∈ [-2.28, -0.58], y ∈ [-0.08, 2.18]) === */}
      <group position={[-1.43, 1.05, -1.04]}>
        {/* Outer thick walnut window casing */}
        <RoundedBox args={[1.82, 0.09, 0.14]} radius={0.012} position={[0, 1.13, 0.02]} castShadow receiveShadow>
          <meshStandardMaterial color="#3c2416" roughness={0.55} />
        </RoundedBox>
        <RoundedBox args={[1.88, 0.075, 0.24]} radius={0.014} position={[0, -1.12, 0.06]} castShadow receiveShadow>
          <meshStandardMaterial color="#462b1b" roughness={0.48} />
        </RoundedBox>
        <RoundedBox args={[0.09, 2.34, 0.14]} radius={0.012} position={[-0.87, 0.0, 0.02]} castShadow receiveShadow>
          <meshStandardMaterial color="#3c2416" roughness={0.55} />
        </RoundedBox>
        <RoundedBox args={[0.09, 2.34, 0.14]} radius={0.012} position={[0.87, 0.0, 0.02]} castShadow receiveShadow>
          <meshStandardMaterial color="#3c2416" roughness={0.55} />
        </RoundedBox>

        {/* Clean interior wooden mullions (2 cols × 3 rows) */}
        <RoundedBox args={[0.036, 2.2, 0.06]} radius={0.006} position={[0, 0, -0.01]} castShadow>
          <meshStandardMaterial color="#372115" roughness={0.58} />
        </RoundedBox>
        <RoundedBox args={[1.68, 0.034, 0.06]} radius={0.006} position={[0, 0.36, -0.01]} castShadow>
          <meshStandardMaterial color="#372115" roughness={0.58} />
        </RoundedBox>
        <RoundedBox args={[1.68, 0.034, 0.06]} radius={0.006} position={[0, -0.36, -0.01]} castShadow>
          <meshStandardMaterial color="#372115" roughness={0.58} />
        </RoundedBox>

        {/* Ultra-subtle reflective glass pane */}
        <mesh position={[0, 0, -0.03]}>
          <planeGeometry args={[1.66, 2.18]} />
          <meshPhysicalMaterial
            color="#d8e8ff"
            transparent
            opacity={0.06}
            roughness={0.08}
            metalness={0.1}
            reflectivity={0.65}
            depthWrite={false}
          />
        </mesh>

        {/* Softly gathered linen side curtains framing the edges */}
        {[-0.78, 0.78].map((cx, idx) => (
          <group key={idx} position={[cx, 0.04, 0.1]}>
            {[-0.04, 0, 0.04].map((fold, fIdx) => (
              <mesh key={fIdx} position={[fold, 0, fIdx * 0.008]} castShadow>
                <cylinderGeometry args={[0.036, 0.048, 2.26, 14]} />
                <meshStandardMaterial color="#d8cab8" roughness={0.92} transparent opacity={0.88} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* === EXTERIOR SKY BACKDROP PLANE (Visible cleanly through window) === */}
      <mesh position={[-1.55, 1.35, -7.8]} material={skyMaterial}>
        <planeGeometry args={[12.5, 8.2]} />
      </mesh>

      {/* === SEASONAL EXTERIOR LIGHT ENTERING THROUGH WINDOW === */}
      <directionalLight
        ref={windowLightRef}
        position={[-2.4, 2.2, -3.2]}
        intensity={1.35}
        color="#ffc4b0"
      />
      {/* Dynamic firework flash bounce light outside window */}
      <pointLight
        ref={fireworkLightRef}
        visible={false}
        position={[-1.45, 1.45, -1.8]}
        intensity={0}
        distance={7.5}
        decay={1.6}
        color="#ffd280"
      />

      {/* === SEASONAL 3D PARTICLES OUTSIDE THE WINDOW === */}
      {/* Spring: Tumbling Cherry Blossom Petals */}
      <instancedMesh ref={petalsRef} args={[petalGeo, undefined, petalSeeds.length]}>
        <meshStandardMaterial
          color="#ffd4de"
          emissive="#ff9eb5"
          emissiveIntensity={0.35}
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Autumn: Spinning Maple Leaves */}
      <instancedMesh ref={mapleRef} args={[mapleGeo, undefined, mapleSeeds.length]}>
        <meshStandardMaterial
          roughness={0.55}
          emissive="#a83d18"
          emissiveIntensity={0.22}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Summer: Glowing Fireflies */}
      <points ref={firefliesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={fireflyData.count}
            array={fireflyData.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={softTex}
          color="#e4ff8f"
          size={0.11}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Winter: Crisp Falling Snow */}
      <points ref={snowRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={snowData.count}
            array={snowData.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={softTex}
          color="#edf5ff"
          size={0.072}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Finale: Multi-Wave 3D Particle Fireworks with Gravity & Trails */}
      <points ref={fireworksRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={fireworkSystem.totalPoints}
            array={fireworkSystem.positions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={fireworkSystem.totalPoints}
            array={fireworkSystem.colors}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={softTex}
          size={0.145}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.96}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>

      {/* === RETRO MECHANICAL SPLIT-FLAP CALENDAR (2026 -> 2027) === */}
      <group
        name="flip-calendar-2027"
        position={[-1.04, 0, -0.32]}
        rotation={[0, 0.32, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectCalendar();
        }}
      >
        {/* Sculpted walnut base pedestal */}
        <RoundedBox args={[0.37, 0.026, 0.13]} radius={0.008} smoothness={4} position={[0, 0.013, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#3c2518" roughness={0.48} />
        </RoundedBox>
        {/* Retro rounded brushed-metal flip housing */}
        <RoundedBox args={[0.35, 0.135, 0.104]} radius={0.018} smoothness={5} position={[0, 0.09, -0.004]} castShadow receiveShadow>
          <meshStandardMaterial color="#272422" roughness={0.36} metalness={0.55} />
        </RoundedBox>
        {/* Brushed brass side rotary knob */}
        <mesh
          geometry={calendarKnobGeo}
          position={[0.175, 0.09, -0.004]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        >
          <meshStandardMaterial color="#cfa662" roughness={0.28} metalness={0.86} />
        </mesh>
        {/* Tiny brass top nameplate accent */}
        <RoundedBox args={[0.11, 0.012, 0.014]} radius={0.004} position={[0, 0.16, -0.004]}>
          <meshStandardMaterial color="#cfa662" roughness={0.32} metalness={0.82} />
        </RoundedBox>

        {/* Horizontal steel hinge rod across all 4 digits */}
        <mesh position={[0, 0.09, 0.052]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0028, 0.0028, 0.31, 10]} />
          <meshStandardMaterial color="#c4a46c" roughness={0.3} metalness={0.85} />
        </mesh>

        {/* Static Digits: "2", "0", "2" */}
        {[
          { x: -0.114, tex: flipTextures.d2 },
          { x: -0.038, tex: flipTextures.d0 },
          { x: 0.038, tex: flipTextures.d2 },
        ].map((d, idx) => (
          <mesh key={idx} position={[d.x, 0.09, 0.0505]}>
            <planeGeometry args={[tileW, tileH]} />
            <meshStandardMaterial map={d.tex} roughness={0.42} metalness={0.08} />
          </mesh>
        ))}

        {/* Animated 4th Split-Flap Digit: "6" flipping crisply to glowing "7" */}
        <group position={[0.114, 0.09, 0.0505]}>
          {/* Revealed Upper Half: glowing "7" */}
          <mesh position={[0, tileH / 4, 0]}>
            <planeGeometry args={[tileW, tileH / 2]} />
            <meshStandardMaterial
              ref={digit7TopMatRef}
              map={flipTextures.d7Top}
              emissive="#ffca6b"
              emissiveMap={flipTextures.d7Top}
              emissiveIntensity={0}
              roughness={0.38}
              toneMapped={false}
            />
          </mesh>
          {/* Base Lower Half: old "6" */}
          <mesh position={[0, -tileH / 4, 0]}>
            <planeGeometry args={[tileW, tileH / 2]} />
            <meshStandardMaterial map={flipTextures.d6Bot} roughness={0.42} />
          </mesh>

          {/* Physically rotating middle-hinged split flap */}
          <group ref={flapGroupRef} position={[0, 0, 0.002]}>
            {/* Front face (starts upright showing upper "6") */}
            <mesh position={[0, tileH / 4, 0.0005]}>
              <planeGeometry args={[tileW, tileH / 2]} />
              <meshStandardMaterial map={flipTextures.d6Top} roughness={0.4} />
            </mesh>
            {/* Back face (swings down 180deg to land upright showing glowing lower "7") */}
            <mesh position={[0, tileH / 4, -0.0005]} rotation={[Math.PI, 0, 0]}>
              <planeGeometry args={[tileW, tileH / 2]} />
              <meshStandardMaterial
                ref={digit7BotMatRef}
                map={flipTextures.d7Bot}
                emissive="#ffca6b"
                emissiveMap={flipTextures.d7Bot}
                emissiveIntensity={0}
                roughness={0.36}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>

        {/* Subtle warm golden aura light once 2027 locks in */}
        <pointLight
          ref={glow2027LightRef}
          visible={false}
          position={[0.11, 0.09, 0.14]}
          intensity={0}
          distance={0.6}
          decay={2}
          color="#ffd17a"
        />
      </group>
    </group>
  );
});
