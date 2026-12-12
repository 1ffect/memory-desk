import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { LoadedPhoto } from '../../utils/photoManager';
import { createVinylGrooveTexture } from '../../utils/proceduralTextures';
import { getSimDelta, getSimTime } from '../../utils/simClock';

interface VinylPlayerProps {
  albumCover: LoadedPhoto | undefined;
  onSelect: () => void;
}

/**
 * Object 6: Retro Walnut & Brushed Aluminum Vinyl Record Player on the right L-wing.
 * Spinning grooved black LP, custom album cover center label + leaning album sleeve,
 * sculpted S-curved metallic tonearm resting on the groove, and delicate floating soundwave rings!
 */
export const VinylPlayer: React.FC<VinylPlayerProps> = React.memo(({ albumCover, onSelect }) => {
  const platterRef = useRef<THREE.Group>(null);
  const waveRefs = useRef<Array<THREE.Mesh | null>>([]);

  const grooveTex = useMemo(() => createVinylGrooveTexture(), []);

  // Turned brass isolation foot & tonearm gimbal base + S-curved tonearm tube
  const { footGeo, tonearmGeo } = useMemo(() => {
    const fPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.015, 0.0),
      new THREE.Vector2(0.019, 0.008),
      new THREE.Vector2(0.016, 0.018),
      new THREE.Vector2(0.0, 0.018),
    ];
    const fg = new THREE.LatheGeometry(fPts, 18);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, -0.04),
      new THREE.Vector3(0.0, 0.002, 0.045),
      new THREE.Vector3(-0.012, 0.0, 0.135),
      new THREE.Vector3(-0.048, -0.006, 0.195),
      new THREE.Vector3(-0.072, -0.012, 0.228),
    ]);
    const ag = new THREE.TubeGeometry(armCurve, 32, 0.0036, 10, false);
    return { footGeo: fg, tonearmGeo: ag };
  }, []);

  useEffect(() => {
    return () => {
      grooveTex.dispose();
      footGeo.dispose();
      tonearmGeo.dispose();
    };
  }, [grooveTex, footGeo, tonearmGeo]);

  useFrame((state, rawDelta) => {
    const t = getSimTime(state.clock.elapsedTime);
    const delta = getSimDelta(rawDelta);
    // Classic 33 1/3 RPM smooth visual spin
    if (platterRef.current) {
      platterRef.current.rotation.y -= delta * 1.15;
    }

    // 3 ultra-delicate expanding golden soundwave rings rising softly above the platter
    waveRefs.current.forEach((ring, i) => {
      if (!ring) return;
      const cycle = ((t * 0.34 + i / 3) % 1);
      const scale = 0.62 + cycle * 0.92;
      ring.scale.set(scale, scale, 1);
      ring.position.y = 0.088 + cycle * 0.13;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.28;
    });
  });

  return (
    <group
      name="retro-vinyl-player"
      position={[1.64, 0, 0.72]}
      rotation={[0, -0.52, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* 4 turned brass isolation feet */}
      {[
        [-0.18, 0, -0.14],
        [0.18, 0, -0.14],
        [-0.18, 0, 0.14],
        [0.18, 0, 0.14],
      ].map(([fx, fy, fz], i) => (
        <mesh key={i} geometry={footGeo} position={[fx, fy, fz]} castShadow>
          <meshStandardMaterial color="#cfa560" roughness={0.28} metalness={0.86} />
        </mesh>
      ))}

      {/* Rounded mid-century walnut plinth */}
      <RoundedBox args={[0.45, 0.056, 0.36]} radius={0.016} smoothness={4} position={[0, 0.044, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#4b2f1f" roughness={0.44} metalness={0.08} />
      </RoundedBox>
      {/* Brushed dark-bronze top deck plate */}
      <RoundedBox args={[0.41, 0.008, 0.32]} radius={0.008} smoothness={3} position={[0, 0.073, 0]} receiveShadow>
        <meshStandardMaterial color="#252220" roughness={0.36} metalness={0.55} />
      </RoundedBox>

      {/* === SPINNING ALUMINUM PLATTER + GROOVED BLACK VINYL LP === */}
      <group ref={platterRef} position={[-0.048, 0.082, 0]}>
        {/* Aluminum platter rim */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.146, 0.148, 0.012, 48]} />
          <meshStandardMaterial color="#c8c2b8" roughness={0.28} metalness={0.82} />
        </mesh>
        {/* Matte black micro-grooved vinyl record */}
        <mesh position={[0, 0.0075, 0]} castShadow>
          <cylinderGeometry args={[0.142, 0.142, 0.0035, 48]} />
          <meshStandardMaterial map={grooveTex} roughness={0.24} metalness={0.38} />
        </mesh>
        {/* Center album cover vinyl label */}
        <mesh position={[0, 0.0098, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.048, 32]} />
          <meshStandardMaterial map={albumCover?.texture ?? null} color={albumCover ? '#ffffff' : '#d6a45c'} roughness={0.42} />
        </mesh>
        {/* Chrome center spindle */}
        <mesh position={[0, 0.016, 0]}>
          <cylinderGeometry args={[0.0035, 0.0035, 0.018, 12]} />
          <meshStandardMaterial color="#dedad2" roughness={0.2} metalness={0.92} />
        </mesh>
      </group>

      {/* === S-CURVED TONEARM & GIMBAL === */}
      <group position={[0.145, 0.082, -0.095]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.032, 0.024, 24]} />
          <meshStandardMaterial color="#b7b0a6" roughness={0.28} metalness={0.82} />
        </mesh>
        {/* Tonearm resting softly on groove */}
        <group position={[0, 0.026, 0]} rotation={[0, -0.22, 0]}>
          <mesh geometry={tonearmGeo} castShadow>
            <meshStandardMaterial color="#d8d2c8" roughness={0.24} metalness={0.88} />
          </mesh>
          {/* Rear brass counterweight */}
          <mesh position={[0, 0.001, -0.044]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.022, 18]} />
            <meshStandardMaterial color="#cca25e" roughness={0.3} metalness={0.86} />
          </mesh>
          {/* Cartridge headshell */}
          <RoundedBox args={[0.016, 0.011, 0.03]} radius={0.003} position={[-0.075, -0.013, 0.236]} rotation={[0, -0.25, 0]} castShadow>
            <meshStandardMaterial color="#1f1e1d" roughness={0.35} metalness={0.5} />
          </RoundedBox>
        </group>
      </group>

      {/* Rotary speed/volume brass knobs & warm amber strobe indicator */}
      <mesh position={[0.165, 0.084, 0.092]} castShadow>
        <cylinderGeometry args={[0.014, 0.016, 0.016, 20]} />
        <meshStandardMaterial color="#d2a862" roughness={0.28} metalness={0.86} />
      </mesh>
      <mesh position={[0.122, 0.082, 0.125]}>
        <sphereGeometry args={[0.0045, 10, 10]} />
        <meshStandardMaterial color="#ffdf9e" emissive="#ffb952" emissiveIntensity={3.0} toneMapped={false} />
      </mesh>

      {/* === LEANING FULL-SIZE ALBUM COVER SLEEVE STAND === */}
      <group position={[0.02, 0.155, -0.245]} rotation={[-0.22, 0.08, 0]}>
        <RoundedBox args={[0.3, 0.3, 0.009]} radius={0.003} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial color="#1b1c24" roughness={0.68} />
        </RoundedBox>
        <mesh position={[0, 0, 0.0052]}>
          <planeGeometry args={[0.292, 0.292]} />
          <meshStandardMaterial
            map={albumCover?.texture ?? null}
            color={albumCover ? '#ffffff' : '#243252'}
            roughness={0.38}
          />
        </mesh>
      </group>

      {/* === FLOATING SUBTLE GOLDEN SOUNDWAVE HALO RINGS === */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            waveRefs.current[idx] = el;
          }}
          position={[-0.048, 0.095, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.145, 0.151, 56]} />
          <meshBasicMaterial
            color="#ffd38a"
            transparent
            opacity={0.2}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
});
