import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { LoadedPhoto } from '../../utils/photoManager';
import { getEffectiveCities, getEffectiveTickets } from '../../data/desk2026';
import { createGlobeTexture, createTicketStubTexture } from '../../utils/proceduralTextures';
import { getSimDelta, getSimTime } from '../../utils/simClock';
import { getStoryBeats } from '../../utils/timeline';

interface TicketBoxAndGlobeProps {
  travelPhotos: LoadedPhoto[];
  publicSafeMode: boolean;
  progressRef: React.MutableRefObject<number>;
  onSelect: () => void;
}

/** Convert geographic (lat, lon) in degrees to a 3D unit sphere point matching Three.js SphereGeometry equirectangular UVs */
function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Object 4:
 * - Open Vintage Teal & Brass Ticket Tin Box: ticket stubs (flight/rail/cinema/concert) + travel postcards
 *   smoothly float upward and fan out in a warm 3D arc when the camera approaches!
 * - Mini Rotating Desk Globe: turned walnut/brass base, meridian arc, vintage map sphere,
 *   and glowing city coordinate light pins.
 */
export const TicketBoxAndGlobe: React.FC<TicketBoxAndGlobeProps> = React.memo(({
  travelPhotos,
  publicSafeMode,
  progressRef,
  onSelect,
}) => {
  const globeSpinRef = useRef<THREE.Group>(null);
  const cardsGroupRef = useRef<THREE.Group>(null);
  const pinPulseRefs = useRef<Array<THREE.Mesh | null>>([]);
  const lastFanRef = useRef(-1);

  const tickets = useMemo(() => getEffectiveTickets(publicSafeMode), [publicSafeMode]);
  const cities = useMemo(() => getEffectiveCities(publicSafeMode), [publicSafeMode]);
  const displayPostcards = useMemo(() => travelPhotos.slice(0, 8), [travelPhotos]);

  const globeTex = useMemo(() => createGlobeTexture(), []);

  const ticketTextures = useMemo(() => {
    return tickets.map((t) => createTicketStubTexture(t));
  }, [tickets]);

  useEffect(() => {
    return () => {
      ticketTextures.forEach((t) => t.dispose());
    };
  }, [ticketTextures]);

  // Turned walnut & brass globe base via LatheGeometry
  const globeBaseGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.072, 0.0),
      new THREE.Vector2(0.074, 0.01),
      new THREE.Vector2(0.062, 0.022),
      new THREE.Vector2(0.024, 0.032),
      new THREE.Vector2(0.016, 0.056),
      new THREE.Vector2(0.022, 0.066),
      new THREE.Vector2(0.0, 0.068),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  useEffect(() => {
    return () => {
      globeTex.dispose();
      globeBaseGeo.dispose();
    };
  }, [globeTex, globeBaseGeo]);

  // Combined showcase items (alternating serrated tickets + travel postcards)
  const fanItems = useMemo(() => {
    const list: Array<
      | { kind: 'ticket'; id: string; tex: THREE.CanvasTexture; w: number; h: number }
      | { kind: 'postcard'; id: string; photo: LoadedPhoto; w: number; h: number }
    > = [];

    const maxLen = Math.max(tickets.length, displayPostcards.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < tickets.length) {
        list.push({
          kind: 'ticket',
          id: tickets[i].id,
          tex: ticketTextures[i],
          w: 0.215,
          h: 0.095,
        });
      }
      if (i < displayPostcards.length) {
        const ph = displayPostcards[i];
        const asp = Math.max(0.7, Math.min(1.55, ph.aspect || 1.33));
        const pw = asp >= 1 ? 0.175 : 0.16 * asp;
        const phH = asp >= 1 ? 0.175 / asp : 0.16;
        list.push({
          kind: 'postcard',
          id: ph.id,
          photo: ph,
          w: pw,
          h: phH,
        });
      }
    }
    return list.slice(0, 11);
  }, [tickets, ticketTextures, displayPostcards]);

  useFrame((state, rawDelta) => {
    const t = getSimTime(state.clock.elapsedTime);
    const delta = getSimDelta(rawDelta);
    const beats = getStoryBeats(progressRef.current);

    // Steady gentle Earth rotation
    if (globeSpinRef.current) {
      globeSpinRef.current.rotation.y += delta * 0.28;
    }

    // Pulse city pin light halos
    pinPulseRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const pulse = 1 + Math.sin(t * 3.2 + idx * 1.1) * 0.35;
      mesh.scale.setScalar(pulse);
    });

    // Smooth fan-out animation of tickets & travel postcards (skip matrix updates when resting tucked inside box)
    if (cardsGroupRef.current) {
      const fan = beats.ticketFanAmount;
      if (fan > 0.0001 || lastFanRef.current !== 0) {
        lastFanRef.current = fan <= 0.0001 ? 0 : fan;
        const children = cardsGroupRef.current.children;
        const n = children.length;
        for (let i = 0; i < n; i++) {
          const child = children[i];
          const norm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
          const layer = i % 2;

          const restX = norm * 0.055;
          const restY = 0.042 + i * 0.0025;
          const restZ = -0.02 + (i - n / 2) * 0.008;
          const restRotX = -0.45;
          const restRotZ = -norm * 0.06;

          const arcAngle = norm * 0.84;
          const arcRadius = 0.25 + layer * 0.055;
          const bob = Math.sin(t * 1.7 + i * 0.7) * 0.008 * fan;

          const targetX = Math.sin(arcAngle) * arcRadius;
          const targetY = 0.13 + Math.cos(arcAngle) * (0.14 + layer * 0.055) + bob;
          const targetZ = 0.02 + layer * 0.045 - Math.abs(norm) * 0.04;
          const targetRotX = -0.14;
          const targetRotZ = -arcAngle * 0.58;
          const targetRotY = -norm * 0.16;

          child.position.set(
            THREE.MathUtils.lerp(restX, targetX, fan),
            THREE.MathUtils.lerp(restY, targetY, fan),
            THREE.MathUtils.lerp(restZ, targetZ, fan),
          );
          child.rotation.set(
            THREE.MathUtils.lerp(restRotX, targetRotX, fan),
            THREE.MathUtils.lerp(0, targetRotY, fan),
            THREE.MathUtils.lerp(restRotZ, targetRotZ, fan),
          );
        }
      }
    }
  });

  const globeRadius = 0.118;

  return (
    <group
      name="ticket-box-and-globe"
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* === VINTAGE TICKET TIN BOX (Left-Mid Desk) === */}
      <group position={[-0.95, 0.005, 0.34]} rotation={[0, 0.34, 0]}>
        {/* Tin box floor & 4 rounded metal walls (hollow open interior!) */}
        <RoundedBox args={[0.29, 0.01, 0.195]} radius={0.004} smoothness={2} position={[0, 0.005, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#345659" roughness={0.38} metalness={0.52} />
        </RoundedBox>
        {/* Front wall */}
        <RoundedBox args={[0.29, 0.088, 0.012]} radius={0.004} smoothness={2} position={[0, 0.046, 0.092]} castShadow receiveShadow>
          <meshStandardMaterial color="#3c6266" roughness={0.34} metalness={0.56} />
        </RoundedBox>
        {/* Back wall */}
        <RoundedBox args={[0.29, 0.088, 0.012]} radius={0.004} smoothness={2} position={[0, 0.046, -0.092]} castShadow receiveShadow>
          <meshStandardMaterial color="#35585c" roughness={0.34} metalness={0.56} />
        </RoundedBox>
        {/* Left & Right walls */}
        <RoundedBox args={[0.012, 0.088, 0.195]} radius={0.004} smoothness={2} position={[-0.139, 0.046, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#3a5e62" roughness={0.34} metalness={0.56} />
        </RoundedBox>
        <RoundedBox args={[0.012, 0.088, 0.195]} radius={0.004} smoothness={2} position={[0.139, 0.046, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#3a5e62" roughness={0.34} metalness={0.56} />
        </RoundedBox>
        {/* Brushed brass front latch plate */}
        <RoundedBox args={[0.056, 0.022, 0.008]} radius={0.003} position={[0, 0.068, 0.1]}>
          <meshStandardMaterial color="#d2a964" roughness={0.28} metalness={0.86} />
        </RoundedBox>

        {/* Hinged open tin lid tilted back cleanly */}
        <group position={[0, 0.088, -0.094]} rotation={[-1.95, 0, 0]}>
          <RoundedBox args={[0.298, 0.018, 0.202]} radius={0.007} smoothness={3} position={[0, 0.006, 0.098]} castShadow>
            <meshStandardMaterial color="#3f676b" roughness={0.34} metalness={0.56} />
          </RoundedBox>
          {/* Brass decorative lid rim */}
          <RoundedBox args={[0.26, 0.005, 0.16]} radius={0.002} position={[0, 0.016, 0.098]}>
            <meshStandardMaterial color="#cfa662" roughness={0.32} metalness={0.82} />
          </RoundedBox>
        </group>

        {/* Floating Fan-Out Tickets & Travel Postcards */}
        <group ref={cardsGroupRef}>
          {fanItems.map((item) => (
            <group key={item.id}>
              {item.kind === 'ticket' ? (
                <mesh castShadow>
                  <planeGeometry args={[item.w, item.h]} />
                  <meshStandardMaterial
                    map={item.tex}
                    transparent
                    alphaTest={0.2}
                    roughness={0.62}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              ) : (
                <group>
                  {/* Warm cream postcard border */}
                  <RoundedBox args={[item.w + 0.016, item.h + 0.018, 0.0035]} radius={0.0015} smoothness={2} castShadow>
                    <meshStandardMaterial color="#f6efe3" roughness={0.76} />
                  </RoundedBox>
                  {/* Crisp travel photograph (zero stretch) */}
                  <mesh position={[0, 0.001, 0.0024]}>
                    <planeGeometry args={[item.w, item.h]} />
                    <meshStandardMaterial map={item.photo.texture} roughness={0.34} />
                  </mesh>
                </group>
              )}
            </group>
          ))}
        </group>
      </group>

      {/* === MINI ROTATING DESK GLOBE === */}
      <group position={[-1.38, 0, 0.08]} rotation={[0, 0.45, 0]}>
        {/* Turned walnut & brass pedestal */}
        <mesh geometry={globeBaseGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#42291a" roughness={0.44} metalness={0.08} />
        </mesh>
        {/* Brass stem collar */}
        <mesh position={[0, 0.072, 0]} castShadow>
          <cylinderGeometry args={[0.011, 0.014, 0.022, 20]} />
          <meshStandardMaterial color="#d2aa65" roughness={0.28} metalness={0.86} />
        </mesh>

        {/* Tilted 23.5deg axial mount + curved brass meridian half-ring */}
        <group position={[0, 0.215, 0]} rotation={[0, 0, -0.41]}>
          <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
            <torusGeometry args={[globeRadius + 0.016, 0.006, 14, 48, Math.PI]} />
            <meshStandardMaterial color="#d2aa65" roughness={0.28} metalness={0.88} />
          </mesh>
          {/* Top & bottom brass axle caps */}
          <mesh position={[0, globeRadius + 0.008, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.02, 14]} />
            <meshStandardMaterial color="#d2aa65" roughness={0.28} metalness={0.88} />
          </mesh>
          <mesh position={[0, -(globeRadius + 0.008), 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.02, 14]} />
            <meshStandardMaterial color="#d2aa65" roughness={0.28} metalness={0.88} />
          </mesh>

          {/* Rotating Vintage Earth Sphere + Glowing City Coordinate Pins */}
          <group ref={globeSpinRef}>
            <mesh castShadow receiveShadow>
              <sphereGeometry args={[globeRadius, 42, 32]} />
              <meshStandardMaterial map={globeTex} roughness={0.56} metalness={0.08} />
            </mesh>

            {cities.map((city, idx) => {
              const p = latLonToVec3(city.lat, city.lon, globeRadius + 0.003);
              return (
                <group key={city.id} position={[p.x, p.y, p.z]}>
                  {/* Bright warm beacon dot */}
                  <mesh>
                    <sphereGeometry args={[0.0056, 12, 12]} />
                    <meshStandardMaterial
                      color="#fff6d6"
                      emissive="#ffbc52"
                      emissiveIntensity={3.0}
                      toneMapped={false}
                    />
                  </mesh>
                  {/* Soft pulsing outer halo */}
                  <mesh
                    ref={(el) => {
                      pinPulseRefs.current[idx] = el;
                    }}
                  >
                    <sphereGeometry args={[0.0095, 12, 12]} />
                    <meshBasicMaterial
                      color="#ffcf78"
                      transparent
                      opacity={0.35}
                      blending={THREE.AdditiveBlending}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>
      </group>
    </group>
  );
});
