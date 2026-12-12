import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import { getSimTime } from '../../utils/simClock';
import {
  createCoffeeLatteTexture,
  createFeltTexture,
  createRng,
  createSoftParticleTexture,
  createWallPlasterTexture,
  createWalnutTexture,
} from '../../utils/proceduralTextures';

/**
 * High-craft L-shaped walnut studio desk, room surround (with left window cutout),
 * beveled charcoal felt desk mat, articulated architect swing-arm lamp with floating warm dust motes,
 * ceramic coffee mug with rising steam particles, minimalist potted indoor plant, and small stationery accents.
 */
export const DeskEnvironment: React.FC = React.memo(() => {
  const dustRef = useRef<THREE.Points>(null);
  const steamRef = useRef<THREE.Points>(null);

  // Procedural material textures
  const { walnut, feltTex, plasterTex, latteTex, particleTex } = useMemo(() => {
    return {
      walnut: createWalnutTexture(),
      feltTex: createFeltTexture(),
      plasterTex: createWallPlasterTexture(),
      latteTex: createCoffeeLatteTexture(),
      particleTex: createSoftParticleTexture('#fff4dd'),
    };
  }, []);

  useEffect(() => {
    return () => {
      walnut.map.dispose();
      walnut.roughnessMap.dispose();
      feltTex.dispose();
      plasterTex.dispose();
      latteTex.dispose();
      particleTex.dispose();
    };
  }, [walnut, feltTex, plasterTex, latteTex, particleTex]);

  // Beveled L-shaped walnut desktop slab via ExtrudeGeometry (smooth rounded corners, no raw sharp boxes)
  const desktopGeo = useMemo(() => {
    const s = new THREE.Shape();
    const r = 0.08;
    // Shape in XY, then rotated -PI/2 around X -> Y becomes -Z, so we author y = -z directly:
    // Main back edge: z = -0.94 -> y = +0.94
    // Main front-left edge: z = +0.76 -> y = -0.76
    // Right L-return front edge: z = +1.58 -> y = -1.58, x = +1.22..+2.22
    s.moveTo(-2.22 + r, 0.94);
    s.lineTo(2.22 - r, 0.94);
    s.quadraticCurveTo(2.22, 0.94, 2.22, 0.94 - r);
    s.lineTo(2.22, -1.58 + r);
    s.quadraticCurveTo(2.22, -1.58, 2.22 - r, -1.58);
    s.lineTo(1.22 + r, -1.58);
    s.quadraticCurveTo(1.22, -1.58, 1.22, -1.58 + r);
    s.lineTo(1.22, -0.76 - r);
    s.quadraticCurveTo(1.22, -0.76, 1.22 - r, -0.76);
    s.lineTo(-2.22 + r, -0.76);
    s.quadraticCurveTo(-2.22, -0.76, -2.22, -0.76 + r);
    s.lineTo(-2.22, 0.94 - r);
    s.quadraticCurveTo(-2.22, 0.94, -2.22 + r, 0.94);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 5,
      curveSegments: 16,
    });
    geo.rotateX(-Math.PI / 2);
    // Normalize UVs nicely across the 4.5m span
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + 2.3) / 4.6, (pos.getZ(i) + 1.0) / 2.6);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Rounded-corner charcoal felt desk mat via ExtrudeGeometry
  const feltMatGeo = useMemo(() => {
    const w = 1.62;
    const h = 0.96;
    const r = 0.06;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.005,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.003,
      bevelSegments: 3,
      curveSegments: 12,
    });
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getZ(i) + h / 2) / h);
    }
    return geo;
  }, []);

  // Lathe geometries for Lamp base, Lamp bell shade, Ceramic Coffee Mug, and Potted Plant Planter
  const { lampBaseGeo, lampShadeGeo, mugGeo, mugHandleGeo, planterGeo, leafGeo } = useMemo(() => {
    // Weighted brushed-brass / matte-espresso lamp base
    const basePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.148, 0.012),
      new THREE.Vector2(0.132, 0.026),
      new THREE.Vector2(0.072, 0.036),
      new THREE.Vector2(0.036, 0.056),
      new THREE.Vector2(0.024, 0.068),
      new THREE.Vector2(0.0, 0.068),
    ];
    const lb = new THREE.LatheGeometry(basePts, 40);

    // Classic curved architect metal lampshade bell
    const shadePts = [
      new THREE.Vector2(0.018, 0.165),
      new THREE.Vector2(0.044, 0.16),
      new THREE.Vector2(0.056, 0.125),
      new THREE.Vector2(0.092, 0.075),
      new THREE.Vector2(0.136, 0.022),
      new THREE.Vector2(0.146, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.128, 0.022),
      new THREE.Vector2(0.084, 0.074),
      new THREE.Vector2(0.048, 0.122),
      new THREE.Vector2(0.038, 0.152),
      new THREE.Vector2(0.016, 0.152),
    ];
    const ls = new THREE.LatheGeometry(shadePts, 42);

    // Handmade glazed ceramic coffee mug (hollow interior + soft rounded lip)
    const mugPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.042, 0.0),
      new THREE.Vector2(0.052, 0.014),
      new THREE.Vector2(0.056, 0.055),
      new THREE.Vector2(0.055, 0.102),
      new THREE.Vector2(0.052, 0.112),
      new THREE.Vector2(0.047, 0.112),
      new THREE.Vector2(0.046, 0.095),
      new THREE.Vector2(0.044, 0.022),
      new THREE.Vector2(0.0, 0.018),
    ];
    const mg = new THREE.LatheGeometry(mugPts, 36);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.051, 0.09, 0),
      new THREE.Vector3(0.084, 0.088, 0),
      new THREE.Vector3(0.09, 0.058, 0),
      new THREE.Vector3(0.08, 0.032, 0),
      new THREE.Vector3(0.051, 0.028, 0),
    ]);
    const mh = new THREE.TubeGeometry(handleCurve, 24, 0.0068, 12, false);

    // Sculpted terracotta/ceramic planter pot with subtle rolled rim
    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.096, 0.032),
      new THREE.Vector2(0.112, 0.115),
      new THREE.Vector2(0.116, 0.168),
      new THREE.Vector2(0.123, 0.178),
      new THREE.Vector2(0.122, 0.194),
      new THREE.Vector2(0.106, 0.194),
      new THREE.Vector2(0.102, 0.162),
      new THREE.Vector2(0.0, 0.156),
    ];
    const pg = new THREE.LatheGeometry(potPts, 36);

    // Organic sculpted botanical leaf
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.052, 0.03, 0.068, 0.105, 0.0, 0.165);
    leafShape.bezierCurveTo(-0.068, 0.105, -0.052, 0.03, 0, 0);
    const lg = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.0025,
      bevelEnabled: true,
      bevelThickness: 0.001,
      bevelSize: 0.001,
      bevelSegments: 2,
      curveSegments: 16,
    });
    // Gentle natural organic arch along leaf length (clamp ly >= 0 for bevel vertices to avoid NaN)
    const lPos = lg.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const ly = Math.max(0, lPos.getY(i));
      const lx = lPos.getX(i);
      const bendZ = -Math.pow(ly / 0.165, 1.8) * 0.042 + Math.abs(lx) * 0.18;
      lPos.setZ(i, lPos.getZ(i) + bendZ);
    }
    lg.computeVertexNormals();

    return {
      lampBaseGeo: lb,
      lampShadeGeo: ls,
      mugGeo: mg,
      mugHandleGeo: mh,
      planterGeo: pg,
      leafGeo: lg,
    };
  }, []);

  // Warm floating dust motes inside the architect lamp light cone
  const dustData = useMemo(() => {
    const count = 170;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count * 3);
    const rand = createRng(772026);
    for (let i = 0; i < count; i++) {
      // Cone volume radiating from lamp bulb (-1.34, 0.86, -0.39) down toward center desk (-0.22, 0.08, 0.14)
      const h = rand(); // 0 near bulb -> 1 near desk
      const radius = 0.07 + h * 0.66;
      const angle = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const cx = THREE.MathUtils.lerp(-1.34, -0.22, h);
      const cy = THREE.MathUtils.lerp(0.86, 0.07, h);
      const cz = THREE.MathUtils.lerp(-0.39, 0.14, h);

      positions[i * 3] = cx + Math.cos(angle) * r;
      positions[i * 3 + 1] = cy + (rand() - 0.5) * 0.08;
      positions[i * 3 + 2] = cz + Math.sin(angle) * r;

      phases[i * 3] = rand() * Math.PI * 2;
      phases[i * 3 + 1] = 0.25 + rand() * 0.45;
      phases[i * 3 + 2] = 0.008 + rand() * 0.018;
    }
    return { positions, basePositions: new Float32Array(positions), phases, count };
  }, []);

  // Rising subtle steam particles above ceramic coffee mug (0.58, 0.12, 0.36)
  const steamData = useMemo(() => {
    const count = 28;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    const rand = createRng(992026);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = rand(); // cycle offset 0..1
      seeds[i * 3 + 1] = rand() * Math.PI * 2; // swirl angle
      seeds[i * 3 + 2] = 0.16 + rand() * 0.14; // rise speed
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
    }
    return { positions, seeds, count };
  }, []);

  // Soft volumetric lamp glow cone shader material (ultra-delicate atmospheric haze)
  const coneMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#ffcb82') },
        uOpacity: { value: 0.068 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.45);
          float vertFade = smoothstep(0.0, 0.72, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
          float alpha = fresnel * vertFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      desktopGeo.dispose();
      feltMatGeo.dispose();
      lampBaseGeo.dispose();
      lampShadeGeo.dispose();
      mugGeo.dispose();
      mugHandleGeo.dispose();
      planterGeo.dispose();
      leafGeo.dispose();
      coneMaterial.dispose();
    };
  }, [desktopGeo, feltMatGeo, lampBaseGeo, lampShadeGeo, mugGeo, mugHandleGeo, planterGeo, leafGeo, coneMaterial]);

  // Animate floating dust motes & rising coffee steam
  useFrame((state) => {
    const t = getSimTime(state.clock.elapsedTime);

    if (dustRef.current) {
      const attr = dustRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const base = dustData.basePositions;
      const phases = dustData.phases;
      for (let i = 0; i < dustData.count; i++) {
        const ph = phases[i * 3];
        const spd = phases[i * 3 + 1];
        const amp = phases[i * 3 + 2];
        arr[i * 3] = base[i * 3] + Math.sin(t * spd + ph) * amp;
        arr[i * 3 + 1] = base[i * 3 + 1] + Math.cos(t * spd * 0.7 + ph * 1.3) * (amp * 0.85);
        arr[i * 3 + 2] = base[i * 3 + 2] + Math.sin(t * spd * 0.85 - ph) * amp;
      }
      attr.needsUpdate = true;
    }

    if (steamRef.current) {
      const attr = steamRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const seeds = steamData.seeds;
      for (let i = 0; i < steamData.count; i++) {
        const life = (seeds[i * 3] + t * seeds[i * 3 + 2]) % 1;
        const ang = seeds[i * 3 + 1] + life * 2.8;
        const spread = 0.008 + life * 0.042;
        arr[i * 3] = Math.cos(ang) * spread;
        arr[i * 3 + 1] = life * 0.28;
        arr[i * 3 + 2] = Math.sin(ang) * spread;
      }
      attr.needsUpdate = true;
    }
  });

  // Target object for warm architect lamp spotlight
  const lampTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.08, 0.0, 0.14);
    return o;
  }, []);

  // Organic potted plant leaves array
  const plantLeaves = useMemo(
    () => [
      { pos: [0.0, 0.17, 0.0], rot: [0.45, 0.2, 0.0], scale: 1.05, color: '#395c44' },
      { pos: [0.02, 0.18, -0.01], rot: [0.62, 1.35, 0.05], scale: 0.96, color: '#456b4f' },
      { pos: [-0.02, 0.175, 0.01], rot: [0.55, 2.55, -0.08], scale: 1.0, color: '#33533d' },
      { pos: [0.01, 0.19, 0.02], rot: [0.48, 3.7, 0.06], scale: 0.88, color: '#4c7555' },
      { pos: [-0.01, 0.18, -0.02], rot: [0.68, 4.9, -0.04], scale: 0.92, color: '#3c6147' },
      { pos: [0.0, 0.21, 0.0], rot: [0.22, 0.8, 0.0], scale: 0.78, color: '#588260' },
      { pos: [0.01, 0.2, -0.01], rot: [0.3, 3.1, 0.0], scale: 0.82, color: '#487051' },
      { pos: [-0.01, 0.21, 0.01], rot: [0.28, 5.4, 0.0], scale: 0.74, color: '#547d5c' },
    ],
    [],
  );

  return (
    <group name="desk-environment">
      {/* === ROOM ENCLOSURE (with clean cutout at left back wall for the 4-season studio window) === */}
      {/* Right & center back wall behind corkboard: x in [-0.58, 3.8] */}
      <mesh position={[1.61, 1.0, -1.06]} receiveShadow>
        <boxGeometry args={[4.38, 4.4, 0.08]} />
        <meshStandardMaterial map={plasterTex} roughness={0.92} metalness={0.02} color="#e8d8c8" />
      </mesh>
      {/* Far-left back wall pillar: x in [-4.0, -2.28] */}
      <mesh position={[-3.14, 1.0, -1.06]} receiveShadow>
        <boxGeometry args={[1.72, 4.4, 0.08]} />
        <meshStandardMaterial map={plasterTex} roughness={0.92} metalness={0.02} color="#e2d2c2" />
      </mesh>
      {/* Wall apron beneath window sill */}
      <mesh position={[-1.43, -0.64, -1.06]} receiveShadow>
        <boxGeometry args={[1.7, 1.12, 0.08]} />
        <meshStandardMaterial map={plasterTex} roughness={0.92} metalness={0.02} color="#ded0c2" />
      </mesh>
      {/* Header wall above studio window */}
      <mesh position={[-1.43, 2.68, -1.06]} receiveShadow>
        <boxGeometry args={[1.7, 1.04, 0.08]} />
        <meshStandardMaterial map={plasterTex} roughness={0.92} metalness={0.02} color="#dfd0c2" />
      </mesh>
      {/* Warm wood trim molding along back wall */}
      <mesh position={[1.45, -0.02, -1.01]} receiveShadow>
        <boxGeometry args={[4.2, 0.055, 0.03]} />
        <meshStandardMaterial color="#3c2618" roughness={0.62} />
      </mesh>
      {/* Subtle dark room side & floor backdrop so wide camera angles stay cozy */}
      <mesh position={[-3.1, 0.8, 0.8]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[5.2, 4.6]} />
        <meshStandardMaterial color="#1f1916" roughness={0.95} />
      </mesh>
      <mesh position={[3.35, 0.8, 0.8]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[5.2, 4.6]} />
        <meshStandardMaterial color="#1d1815" roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.78, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 7]} />
        <meshStandardMaterial color="#1b1410" roughness={0.85} />
      </mesh>

      {/* === L-SHAPED WALNUT DESKTOP === */}
      <mesh geometry={desktopGeo} position={[0, -0.076, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          map={walnut.map}
          roughnessMap={walnut.roughnessMap}
          roughness={0.44}
          metalness={0.06}
        />
      </mesh>

      {/* Tapered sculpted walnut legs & structural rails */}
      {[
        [-2.04, -0.43, -0.74],
        [-2.04, -0.43, 0.6],
        [2.04, -0.43, -0.74],
        [2.04, -0.43, 1.42],
        [1.38, -0.43, 1.42],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={idx} position={[lx, ly, lz]} castShadow receiveShadow>
          <cylinderGeometry args={[0.032, 0.021, 0.72, 20]} />
          <meshStandardMaterial color="#362115" roughness={0.55} metalness={0.08} />
        </mesh>
      ))}
      {/* Brushed brass leg ferrules */}
      {[
        [-2.04, -0.74, -0.74],
        [-2.04, -0.74, 0.6],
        [2.04, -0.74, -0.74],
        [2.04, -0.74, 1.42],
        [1.38, -0.74, 1.42],
      ].map(([lx, ly, lz], idx) => (
        <mesh key={`f-${idx}`} position={[lx, ly, lz]}>
          <cylinderGeometry args={[0.022, 0.02, 0.07, 18]} />
          <meshStandardMaterial color="#c29c5c" roughness={0.34} metalness={0.85} />
        </mesh>
      ))}
      {/* Under-desk sleek walnut drawer unit on right side */}
      <RoundedBox args={[0.72, 0.34, 0.62]} radius={0.025} smoothness={4} position={[1.7, -0.26, 0.02]} castShadow>
        <meshStandardMaterial color="#3e2719" roughness={0.52} metalness={0.05} />
      </RoundedBox>
      {/* Brass drawer pulls */}
      <mesh position={[1.7, -0.18, 0.34]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.006, 0.12, 8, 12]} />
        <meshStandardMaterial color="#c8a15e" roughness={0.3} metalness={0.86} />
      </mesh>
      <mesh position={[1.7, -0.34, 0.34]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.006, 0.12, 8, 12]} />
        <meshStandardMaterial color="#c8a15e" roughness={0.3} metalness={0.86} />
      </mesh>

      {/* === CHARCOAL WOOL FELT DESK MAT === */}
      <mesh geometry={feltMatGeo} position={[-0.02, 0.002, 0.18]} receiveShadow>
        <meshStandardMaterial map={feltTex} roughness={0.94} metalness={0.02} />
      </mesh>

      {/* Soft grounded ContactShadows baked once on mount (frames={2}) to avoid 60fps full-scene shadow re-renders */}
      <ContactShadows
        position={[0, 0.0015, 0.18]}
        frames={2}
        opacity={0.48}
        scale={5.2}
        blur={1.9}
        far={1.3}
        resolution={512}
        color="#120a06"
      />

      {/* === ARTICULATED ARCHITECT SWING-ARM DESK LAMP === */}
      <group name="architect-lamp" position={[-1.62, 0, -0.52]} rotation={[0, -0.44, 0]}>
        {/* Weighted lathe base */}
        <mesh geometry={lampBaseGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#2b2623" roughness={0.38} metalness={0.58} />
        </mesh>
        {/* Brass base trim collar */}
        <mesh position={[0, 0.055, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.044, 0.018, 24]} />
          <meshStandardMaterial color="#cfa564" roughness={0.28} metalness={0.88} />
        </mesh>

        {/* Lower articulated double arms leaning slightly back */}
        <group position={[0, 0.068, 0]} rotation={[0, 0, 0.22]}>
          <mesh position={[0, 0.27, 0.014]} castShadow>
            <cylinderGeometry args={[0.0075, 0.0075, 0.54, 14]} />
            <meshStandardMaterial color="#2f2a27" roughness={0.35} metalness={0.72} />
          </mesh>
          <mesh position={[0, 0.27, -0.014]} castShadow>
            <cylinderGeometry args={[0.0075, 0.0075, 0.54, 14]} />
            <meshStandardMaterial color="#2f2a27" roughness={0.35} metalness={0.72} />
          </mesh>
          {/* Brass elbow pivot joint */}
          <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.046, 20]} />
            <meshStandardMaterial color="#cfa564" roughness={0.28} metalness={0.86} />
          </mesh>

          {/* Upper cantilever arm reaching over desk */}
          <group position={[0, 0.54, 0]} rotation={[0, 0, -1.06]}>
            <mesh position={[0, 0.29, 0]} castShadow>
              <cylinderGeometry args={[0.009, 0.009, 0.58, 16]} />
              <meshStandardMaterial color="#2f2a27" roughness={0.35} metalness={0.72} />
            </mesh>
            {/* Wrist brass swivel joint */}
            <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, 0.036, 18]} />
              <meshStandardMaterial color="#d2aa68" roughness={0.28} metalness={0.86} />
            </mesh>

            {/* Curved metal bell lampshade hanging directly from wrist swivel joint, angled toward desk */}
            <group position={[0, 0.58, 0]} rotation={[0, 0, 0.56]}>
              <group position={[0, -0.165, 0]}>
                <mesh geometry={lampShadeGeo} castShadow>
                  <meshStandardMaterial color="#2c302c" roughness={0.34} metalness={0.52} />
                </mesh>
                {/* Warm brushed gold interior reflector liner tucked cleanly inside bell */}
                <mesh position={[0, 0.056, 0]}>
                  <coneGeometry args={[0.118, 0.105, 32, 1, true]} />
                  <meshStandardMaterial
                    color="#f0c272"
                    emissive="#ffae52"
                    emissiveIntensity={0.65}
                    roughness={0.32}
                    metalness={0.65}
                    side={THREE.BackSide}
                  />
                </mesh>
                {/* Glowing warm frosted bulb (triggers subtle Bloom) */}
                <mesh position={[0, 0.068, 0]}>
                  <sphereGeometry args={[0.036, 20, 20]} />
                  <meshStandardMaterial
                    color="#fff7e6"
                    emissive="#ffcf82"
                    emissiveIntensity={3.4}
                    toneMapped={false}
                  />
                </mesh>
                {/* Subtle volumetric warm light cone */}
                <mesh position={[0, -0.56, 0]} material={coneMaterial}>
                  <cylinderGeometry args={[0.13, 0.72, 1.18, 32, 1, true]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* Primary warm key SpotLight emanating directly from inside the architect lamp shade */}
      <primitive object={lampTarget} />
      <spotLight
        position={[-1.34, 0.86, -0.39]}
        target={lampTarget}
        angle={0.94}
        penumbra={0.82}
        intensity={5.4}
        distance={7.0}
        decay={1.42}
        color="#ffcf8a"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      {/* Floating warm dust motes drifting lazily inside the lamp cone */}
      <points ref={dustRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={dustData.count}
            array={dustData.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          map={particleTex}
          color="#ffe0a8"
          size={0.015}
          sizeAttenuation
          transparent
          opacity={0.48}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* === CERAMIC COFFEE MUG + CORK COASTER + RISING STEAM === */}
      <group name="coffee-mug" position={[0.56, 0.008, 0.36]} rotation={[0, -0.62, 0]}>
        {/* Round cork coaster */}
        <mesh position={[0, 0.003, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.072, 0.074, 0.006, 28]} />
          <meshStandardMaterial color="#8f6746" roughness={0.9} />
        </mesh>
        {/* Turned stoneware mug */}
        <mesh geometry={mugGeo} position={[0, 0.006, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#e5dacb" roughness={0.28} metalness={0.05} />
        </mesh>
        {/* Curved ceramic handle */}
        <mesh geometry={mugHandleGeo} position={[0, 0.006, 0]} castShadow>
          <meshStandardMaterial color="#e5dacb" roughness={0.28} metalness={0.05} />
        </mesh>
        {/* Latte art liquid surface */}
        <mesh position={[0, 0.098, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.0455, 28]} />
          <meshStandardMaterial map={latteTex} roughness={0.18} metalness={0.05} />
        </mesh>
        {/* Rising ultra-delicate steam particles */}
        <points ref={steamRef} position={[0, 0.105, 0]}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={steamData.count}
              array={steamData.positions}
              itemSize={3}
            />
          </bufferGeometry>
          <pointsMaterial
            map={particleTex}
            color="#fff7ec"
            size={0.052}
            sizeAttenuation
            transparent
            opacity={0.14}
            depthWrite={false}
            blending={THREE.NormalBlending}
          />
        </points>
      </group>

      {/* === MINIMALIST POTTED INDOOR PLANT === */}
      <group name="potted-plant" position={[-1.88, 0, 0.28]}>
        {/* Ceramic saucer */}
        <mesh position={[0, 0.006, 0]} receiveShadow>
          <cylinderGeometry args={[0.092, 0.084, 0.012, 32]} />
          <meshStandardMaterial color="#a6684f" roughness={0.72} />
        </mesh>
        {/* Turned terracotta planter */}
        <mesh geometry={planterGeo} position={[0, 0.008, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#b97559" roughness={0.68} metalness={0.04} />
        </mesh>
        {/* Rich dark potting soil */}
        <mesh position={[0, 0.168, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.104, 24]} />
          <meshStandardMaterial color="#2a1e17" roughness={0.96} />
        </mesh>
        {/* Layered organic sculpted leaves & slender stems */}
        {plantLeaves.map((leaf, i) => (
          <group
            key={i}
            position={leaf.pos as [number, number, number]}
            rotation={leaf.rot as [number, number, number]}
            scale={leaf.scale}
          >
            <mesh position={[0, 0.05, 0]} castShadow>
              <cylinderGeometry args={[0.0032, 0.0045, 0.1, 8]} />
              <meshStandardMaterial color="#2f4d36" roughness={0.7} />
            </mesh>
            <mesh geometry={leafGeo} position={[0, 0.095, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={leaf.color} roughness={0.46} metalness={0.04} />
            </mesh>
          </group>
        ))}
      </group>

      {/* === SUBTLE STATIONERY DETAILS (Brass fountain pen & stacked notebooks) === */}
      {/* Brass fountain pen resting beside the album */}
      <group position={[0.38, 0.014, 0.44]} rotation={[0, 0.42, Math.PI / 2]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.0062, 0.145, 8, 16]} />
          <meshStandardMaterial color="#24272d" roughness={0.28} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.0068, 0.0068, 0.012, 16]} />
          <meshStandardMaterial color="#d4ab66" roughness={0.26} metalness={0.88} />
        </mesh>
      </group>

      {/* Cozy stack of two linen hardcover notebooks on far back-right corner */}
      <group position={[1.88, 0, -0.66]}>
        <RoundedBox args={[0.32, 0.036, 0.24]} radius={0.007} smoothness={2} position={[0, 0.018, 0]} rotation={[0, -0.18, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#46554b" roughness={0.78} />
        </RoundedBox>
        <RoundedBox args={[0.28, 0.03, 0.21]} radius={0.006} smoothness={2} position={[-0.01, 0.051, 0.01]} rotation={[0, 0.12, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#8f5b47" roughness={0.76} />
        </RoundedBox>
      </group>
    </group>
  );
});
