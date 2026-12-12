import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import type { LoadedPhoto } from '../../utils/photoManager';
import { createCorkTexture, createPolaroidFrameTexture, createRng } from '../../utils/proceduralTextures';

interface PhotoWallProps {
  photos: LoadedPhoto[];
  onSelect: () => void;
}

interface PolaroidSlot {
  photo: LoadedPhoto;
  x: number;
  y: number;
  z: number;
  rotZ: number;
  photoW: number;
  photoH: number;
  cardW: number;
  cardH: number;
  fastener: 'pin' | 'tape';
  fastenerColor: string;
  tapeAngle: number;
}

const PIN_COLORS = ['#d96b52', '#e8b658', '#6a9689', '#c9788b', '#5f82a6', '#e0935c'];
const TAPE_COLORS = ['#f4d9a6', '#e8c4b8', '#c8d9c5', '#d2d8e8', '#f0ceb5'];

/**
 * Object 1: Corkboard Photo Wall (24–36 adaptive-aspect Polaroids with 3D pushpins / washi tape)
 * + Gently curved warm Fairy Lights garland (instanced sockets & bulbs for high FPS).
 */
export const PhotoWall: React.FC<PhotoWallProps> = React.memo(({ photos, onSelect }) => {
  const corkTex = useMemo(() => createCorkTexture(), []);
  const socketInstRef = useRef<THREE.InstancedMesh>(null);
  const bulbInstRef = useRef<THREE.InstancedMesh>(null);

  // Turned 3D pushpin geometry (LatheGeometry)
  const pinGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.0022, 0.0),
      new THREE.Vector2(0.0022, 0.006),
      new THREE.Vector2(0.0085, 0.009),
      new THREE.Vector2(0.0065, 0.014),
      new THREE.Vector2(0.0052, 0.019),
      new THREE.Vector2(0.0092, 0.023),
      new THREE.Vector2(0.0075, 0.026),
      new THREE.Vector2(0.0, 0.027),
    ];
    const geo = new THREE.LatheGeometry(pts, 14);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  // Multi-swag catenary fairy light copper wire & 26 instanced bulb geometries
  const { wireGeo, bulbPositions, socketGeo, bulbGeo } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const totalW = 2.48;
    const swags = 3;
    const samples = 48;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const x = -totalW / 2 + u * totalW;
      const swagPhase = (u * swags) % 1;
      const sag = Math.sin(swagPhase * Math.PI) * 0.115;
      const y = 0.78 - sag;
      const z = 0.048 + Math.sin(swagPhase * Math.PI) * 0.018;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 64, 0.0024, 6, false);

    const bulbs: THREE.Vector3[] = [];
    const numBulbs = 26;
    for (let b = 0; b < numBulbs; b++) {
      const t = (b + 0.5) / numBulbs;
      const p = curve.getPoint(t);
      bulbs.push(new THREE.Vector3(p.x, p.y - 0.011, p.z + 0.006));
    }

    const sGeo = new THREE.CylinderGeometry(0.003, 0.0035, 0.007, 8);
    const bGeo = new THREE.SphereGeometry(0.0095, 10, 10);

    return { wireGeo: tube, bulbPositions: bulbs, socketGeo: sGeo, bulbGeo: bGeo };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    bulbPositions.forEach((pos, idx) => {
      if (socketInstRef.current) {
        dummy.position.set(pos.x, pos.y + 0.007, pos.z);
        dummy.updateMatrix();
        socketInstRef.current.setMatrixAt(idx, dummy.matrix);
      }
      if (bulbInstRef.current) {
        dummy.position.set(pos.x, pos.y, pos.z);
        dummy.updateMatrix();
        bulbInstRef.current.setMatrixAt(idx, dummy.matrix);
      }
    });
    if (socketInstRef.current) socketInstRef.current.instanceMatrix.needsUpdate = true;
    if (bulbInstRef.current) bulbInstRef.current.instanceMatrix.needsUpdate = true;
  }, [bulbPositions]);

  // Build organic curated Polaroid gallery layout (up to 30 photos, zero stretching!)
  const slots = useMemo<PolaroidSlot[]>(() => {
    const displayPhotos = photos.slice(0, 30);
    const count = displayPhotos.length;
    if (count === 0) return [];

    const rand = createRng(202611);
    const cols = count <= 24 ? 6 : 8;
    const rows = Math.ceil(count / cols);
    const boardInnerW = 2.18;
    const boardInnerH = 1.24;

    return displayPhotos.map((photo, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const rowItems = Math.min(cols, count - row * cols);

      const cellW = boardInnerW / Math.max(1, rowItems);
      const cellH = boardInnerH / Math.max(1, rows);

      const baseX = -boardInnerW / 2 + cellW * (col + 0.5);
      const baseY = boardInnerH / 2 - cellH * (row + 0.5) - 0.03;
      const jitterX = (rand() - 0.5) * cellW * 0.18;
      const jitterY = (rand() - 0.5) * cellH * 0.16;

      // Preserve natural aspect ratio strictly (never stretch!)
      const safeAspect = Math.max(0.58, Math.min(1.72, photo.aspect || 1));
      const maxDim = count > 24 ? 0.185 : 0.21;
      let photoW: number;
      let photoH: number;
      if (safeAspect >= 1) {
        photoW = maxDim;
        photoH = maxDim / safeAspect;
      } else {
        photoH = maxDim;
        photoW = maxDim * safeAspect;
      }

      const padSide = 0.014;
      const padTop = 0.014;
      const padChin = 0.044;
      const cardW = photoW + padSide * 2;
      const cardH = photoH + padTop + padChin;

      return {
        photo,
        x: baseX + jitterX,
        y: baseY + jitterY,
        z: 0.015 + (idx % 5) * 0.0022,
        rotZ: (rand() - 0.5) * 0.16,
        photoW,
        photoH,
        cardW,
        cardH,
        fastener: idx % 3 === 1 ? 'tape' : 'pin',
        fastenerColor:
          idx % 3 === 1
            ? TAPE_COLORS[idx % TAPE_COLORS.length]
            : PIN_COLORS[idx % PIN_COLORS.length],
        tapeAngle: (rand() - 0.5) * 0.45,
      };
    });
  }, [photos]);

  const cardTextures = useMemo(() => {
    return slots.map((s) => createPolaroidFrameTexture(s.photo.date, s.photo.caption));
  }, [slots]);

  useEffect(() => {
    return () => {
      cardTextures.forEach((t) => t.dispose());
    };
  }, [cardTextures]);

  useEffect(() => {
    return () => {
      corkTex.dispose();
      pinGeo.dispose();
      wireGeo.dispose();
      socketGeo.dispose();
      bulbGeo.dispose();
    };
  }, [corkTex, pinGeo, wireGeo, socketGeo, bulbGeo]);

  return (
    <group
      name="corkboard-photo-wall"
      position={[0.88, 1.15, -0.99]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Corkboard backing slab */}
      <mesh position={[0, 0, 0.006]} receiveShadow>
        <planeGeometry args={[2.36, 1.46]} />
        <meshStandardMaterial map={corkTex} roughness={0.93} metalness={0.01} />
      </mesh>

      {/* Rounded walnut outer frame bars */}
      <RoundedBox args={[2.48, 0.068, 0.05]} radius={0.012} smoothness={3} position={[0, 0.75, 0.016]} castShadow receiveShadow>
        <meshStandardMaterial color="#452a1b" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[2.48, 0.068, 0.05]} radius={0.012} smoothness={3} position={[0, -0.75, 0.016]} castShadow receiveShadow>
        <meshStandardMaterial color="#452a1b" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.068, 1.56, 0.05]} radius={0.012} smoothness={3} position={[-1.21, 0, 0.016]} castShadow receiveShadow>
        <meshStandardMaterial color="#452a1b" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.068, 1.56, 0.05]} radius={0.012} smoothness={3} position={[1.21, 0, 0.016]} castShadow receiveShadow>
        <meshStandardMaterial color="#452a1b" roughness={0.5} />
      </RoundedBox>

      {/* Polaroid Photo Array (lightweight cardstock geometry without redundant wall shadow passes) */}
      {slots.map((slot, idx) => (
        <group
          key={`${slot.photo.id}-${idx}`}
          position={[slot.x, slot.y, slot.z]}
          rotation={[0, 0, slot.rotZ]}
        >
          {/* Polaroid cardstock */}
          <mesh receiveShadow>
            <boxGeometry args={[slot.cardW, slot.cardH, 0.0045]} />
            <meshStandardMaterial map={cardTextures[idx]} roughness={0.74} metalness={0.02} />
          </mesh>

          {/* Actual Photo Print — exact aspect ratio preserved */}
          <mesh position={[0, (0.044 - 0.014) / 2, 0.0028]}>
            <planeGeometry args={[slot.photoW, slot.photoH]} />
            <meshStandardMaterial map={slot.photo.texture} roughness={0.34} metalness={0.04} />
          </mesh>

          {/* Fastener: Glossy 3D Pushpin OR Semi-transparent Pastel Washi Tape */}
          {slot.fastener === 'pin' ? (
            <mesh geometry={pinGeo} position={[0, slot.cardH / 2 - 0.012, 0.002]}>
              <meshStandardMaterial color={slot.fastenerColor} roughness={0.25} metalness={0.18} />
            </mesh>
          ) : (
            <mesh position={[0, slot.cardH / 2 - 0.003, 0.0042]} rotation={[0, 0, slot.tapeAngle]}>
              <planeGeometry args={[0.058, 0.017]} />
              <meshStandardMaterial
                color={slot.fastenerColor}
                transparent
                opacity={0.72}
                roughness={0.85}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* === WARM FAIRY LIGHTS GARLAND (Instanced sockets & bulbs: 2 draw calls instead of 52) === */}
      <mesh geometry={wireGeo}>
        <meshStandardMaterial color="#6e5338" roughness={0.42} metalness={0.75} />
      </mesh>
      <instancedMesh ref={socketInstRef} args={[socketGeo, undefined, bulbPositions.length]}>
        <meshStandardMaterial color="#7d5d3b" metalness={0.8} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={bulbInstRef} args={[bulbGeo, undefined, bulbPositions.length]}>
        <meshStandardMaterial
          color="#fff6dd"
          emissive="#ffbe62"
          emissiveIntensity={2.85}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Single unified warm fairy-light wall-wash light */}
      <pointLight position={[0.05, 0.62, 0.38]} intensity={1.15} distance={2.9} decay={2} color="#ffc978" />
    </group>
  );
});
