import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { createRng } from '../../utils/proceduralTextures';
import { getSimTime } from '../../utils/simClock';
import { getStoryBeats } from '../../utils/timeline';

interface GashaponMachineProps {
  progressRef: React.MutableRefObject<number>;
  onSelect: () => void;
}

const CAPSULE_COLORS = [
  '#e88d72', '#f2c16b', '#7db09e', '#8ba8cc', '#d48fa8',
  '#e5a467', '#9fb886', '#b898c9', '#df7c68', '#f0cf82',
];

/**
 * Object 5: Mini Retro Desktop Gashapon Machine.
 * Turned & chamfered warm terracotta/cream housing, clear glossy glass dome packed with 22 instanced
 * two-tone capsules (2 draw calls instead of 44!), rotating brass crank, and glowing golden capsule drop!
 */
export const GashaponMachine: React.FC<GashaponMachineProps> = React.memo(({ progressRef, onSelect }) => {
  const crankRef = useRef<THREE.Group>(null);
  const droppedCapsuleRef = useRef<THREE.Group>(null);
  const droppedGlowLightRef = useRef<THREE.PointLight>(null);
  const bottomCapsInstRef = useRef<THREE.InstancedMesh>(null);
  const topCapsInstRef = useRef<THREE.InstancedMesh>(null);

  const { pedestalGeo, collarGeo, capGeo, hemiBottomGeo, hemiTopGeo } = useMemo(() => {
    const pedPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.118, 0.0),
      new THREE.Vector2(0.122, 0.016),
      new THREE.Vector2(0.11, 0.036),
      new THREE.Vector2(0.098, 0.135),
      new THREE.Vector2(0.106, 0.155),
      new THREE.Vector2(0.092, 0.165),
      new THREE.Vector2(0.0, 0.165),
    ];
    const colPts = [
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.106, 0.0),
      new THREE.Vector2(0.112, 0.012),
      new THREE.Vector2(0.105, 0.024),
      new THREE.Vector2(0.092, 0.024),
    ];
    const topPts = [
      new THREE.Vector2(0.0, 0.042),
      new THREE.Vector2(0.014, 0.038),
      new THREE.Vector2(0.012, 0.024),
      new THREE.Vector2(0.046, 0.018),
      new THREE.Vector2(0.068, 0.004),
      new THREE.Vector2(0.066, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    return {
      pedestalGeo: new THREE.LatheGeometry(pedPts, 32),
      collarGeo: new THREE.LatheGeometry(colPts, 32),
      capGeo: new THREE.LatheGeometry(topPts, 28),
      hemiBottomGeo: new THREE.SphereGeometry(0.021, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      hemiTopGeo: new THREE.SphereGeometry(0.021, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    };
  }, []);

  useEffect(() => {
    return () => {
      pedestalGeo.dispose();
      collarGeo.dispose();
      capGeo.dispose();
      hemiBottomGeo.dispose();
      hemiTopGeo.dispose();
    };
  }, [pedestalGeo, collarGeo, capGeo, hemiBottomGeo, hemiTopGeo]);

  // 22 packed colorful two-tone capsules inside the glass dome
  const innerCapsules = useMemo(() => {
    const rand = createRng(202655);
    const items: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      color: THREE.Color;
    }> = [];

    const layers = [
      { y: 0.2, r: 0.064, count: 8 },
      { y: 0.244, r: 0.072, count: 9 },
      { y: 0.285, r: 0.044, count: 5 },
    ];
    let idx = 0;
    for (const layer of layers) {
      for (let i = 0; i < layer.count; i++) {
        const ang = (i / layer.count) * Math.PI * 2 + rand() * 0.35;
        const rad = layer.r * (0.72 + rand() * 0.3);
        items.push({
          pos: [Math.cos(ang) * rad, layer.y + (rand() - 0.5) * 0.012, Math.sin(ang) * rad],
          rot: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
          color: new THREE.Color(CAPSULE_COLORS[idx % CAPSULE_COLORS.length]),
        });
        idx++;
      }
    }
    return items;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    innerCapsules.forEach((cap, idx) => {
      dummy.position.set(cap.pos[0], cap.pos[1], cap.pos[2]);
      dummy.rotation.set(cap.rot[0], cap.rot[1], cap.rot[2]);
      dummy.updateMatrix();
      if (bottomCapsInstRef.current) {
        bottomCapsInstRef.current.setMatrixAt(idx, dummy.matrix);
        bottomCapsInstRef.current.setColorAt(idx, cap.color);
      }
      if (topCapsInstRef.current) {
        topCapsInstRef.current.setMatrixAt(idx, dummy.matrix);
      }
    });
    if (bottomCapsInstRef.current) {
      bottomCapsInstRef.current.instanceMatrix.needsUpdate = true;
      if (bottomCapsInstRef.current.instanceColor) bottomCapsInstRef.current.instanceColor.needsUpdate = true;
    }
    if (topCapsInstRef.current) {
      topCapsInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [innerCapsules]);

  useFrame((state) => {
    const beats = getStoryBeats(progressRef.current);

    if (crankRef.current) {
      crankRef.current.rotation.z = -beats.gashaponCrank * Math.PI * 2.25;
    }

    if (droppedCapsuleRef.current) {
      const d = beats.gashaponDrop;
      const isVis = d > 0.01;
      droppedCapsuleRef.current.visible = isVis;
      if (isVis) {
        const t = getSimTime(state.clock.elapsedTime);
        const bounce = d > 0.45 ? Math.abs(Math.sin(((d - 0.45) / 0.55) * Math.PI * 1.5)) * 0.022 * (1 - d) : 0;
        const y = THREE.MathUtils.lerp(0.06, 0.023, Math.min(1, d * 1.35)) + bounce;
        const z = THREE.MathUtils.lerp(0.088, 0.228, d);
        const x = Math.sin(d * Math.PI) * 0.018;
        droppedCapsuleRef.current.position.set(x, y, z);
        droppedCapsuleRef.current.rotation.set(d * Math.PI * 3.1, 0.35 + Math.sin(t * 1.8) * 0.08, 0.32);
      }
    }

    if (droppedGlowLightRef.current) {
      const active = beats.gashaponGlow > 0.008;
      droppedGlowLightRef.current.visible = active;
      if (active) {
        const pulse = 0.85 + Math.sin(getSimTime(state.clock.elapsedTime) * 2.8) * 0.15;
        droppedGlowLightRef.current.intensity = beats.gashaponGlow * 0.95 * pulse;
      }
    }
  });

  return (
    <group
      name="gashapon-machine"
      position={[1.4, 0, -0.22]}
      rotation={[0, -0.5, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Retro terracotta-crimson turned dispenser body */}
      <mesh geometry={pedestalGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#b45646" roughness={0.34} metalness={0.14} />
      </mesh>

      {/* Cream brushed collar under glass globe */}
      <mesh geometry={collarGeo} position={[0, 0.158, 0]} castShadow>
        <meshStandardMaterial color="#e8decb" roughness={0.32} metalness={0.18} />
      </mesh>

      {/* Front polished chrome/cream face plate */}
      <RoundedBox args={[0.105, 0.118, 0.022]} radius={0.01} smoothness={3} position={[0, 0.086, 0.095]} castShadow>
        <meshStandardMaterial color="#e6dac6" roughness={0.3} metalness={0.35} />
      </RoundedBox>

      {/* Recessed dispenser chute pocket */}
      <RoundedBox args={[0.062, 0.044, 0.018]} radius={0.008} smoothness={2} position={[0, 0.048, 0.102]}>
        <meshStandardMaterial color="#251d1a" roughness={0.6} />
      </RoundedBox>

      {/* Rotatable cross-bar brass crank knob */}
      <group ref={crankRef} position={[0, 0.108, 0.112]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.026, 0.012, 20]} />
          <meshStandardMaterial color="#d4ab65" roughness={0.26} metalness={0.88} />
        </mesh>
        <RoundedBox args={[0.056, 0.012, 0.018]} radius={0.004} smoothness={2} position={[0, 0, 0.01]}>
          <meshStandardMaterial color="#deb772" roughness={0.24} metalness={0.88} />
        </RoundedBox>
      </group>

      {/* Instanced Packed Two-Tone Mini Capsules Inside the Glass Dome */}
      <instancedMesh ref={bottomCapsInstRef} args={[hemiBottomGeo, undefined, innerCapsules.length]}>
        <meshStandardMaterial roughness={0.28} metalness={0.06} />
      </instancedMesh>
      <instancedMesh ref={topCapsInstRef} args={[hemiTopGeo, undefined, innerCapsules.length]}>
        <meshStandardMaterial color="#faf4ea" roughness={0.2} metalness={0.04} />
      </instancedMesh>

      {/* Clear Glossy Glass Dome */}
      <mesh position={[0, 0.258, 0]}>
        <sphereGeometry args={[0.122, 32, 24]} />
        <meshPhysicalMaterial
          color="#fffaf2"
          transparent
          opacity={0.24}
          roughness={0.06}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          reflectivity={0.9}
          depthWrite={false}
        />
      </mesh>

      {/* Turned terracotta top lid + brass finial knob */}
      <mesh geometry={capGeo} position={[0, 0.366, 0]} castShadow>
        <meshStandardMaterial color="#b45646" roughness={0.34} metalness={0.14} />
      </mesh>
      <mesh position={[0, 0.408, 0]}>
        <sphereGeometry args={[0.014, 16, 16]} />
        <meshStandardMaterial color="#d4ab65" roughness={0.25} metalness={0.88} />
      </mesh>

      {/* === DROPPED GLOWING GOLDEN CAPSULE === */}
      <group ref={droppedCapsuleRef} position={[0, 0.023, 0.22]} visible={false}>
        <mesh castShadow>
          <sphereGeometry args={[0.023, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial
            color="#f5b95b"
            emissive="#ffad3b"
            emissiveIntensity={1.65}
            roughness={0.22}
            toneMapped={false}
          />
        </mesh>
        <mesh castShadow>
          <sphereGeometry args={[0.023, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color="#fff7e6"
            emissive="#ffd68a"
            emissiveIntensity={1.15}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0235, 0.002, 8, 20]} />
          <meshStandardMaterial color="#fff8e0" emissive="#ffd175" emissiveIntensity={3.0} toneMapped={false} />
        </mesh>
        <pointLight ref={droppedGlowLightRef} visible={false} intensity={0} distance={0.7} decay={2} color="#ffca6e" />
      </group>
    </group>
  );
});
