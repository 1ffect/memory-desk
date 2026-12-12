import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { LoadedPhoto } from '../../utils/photoManager';
import { createLinenCoverTexture } from '../../utils/proceduralTextures';
import { getStoryBeats } from '../../utils/timeline';

interface FlipAlbumProps {
  photos: LoadedPhoto[];
  progressRef: React.MutableRefObject<number>;
  onSelect: () => void;
}

/** Draw an archival cream album page with 1–2 non-stretched photos, paper corner mounts & handwritten caption */
function renderAlbumPageTexture(
  primary: LoadedPhoto,
  secondary: LoadedPhoto | undefined,
  pageNumber: number,
  side: 'left' | 'right',
): THREE.CanvasTexture {
  const w = 640;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm archival cotton paper
  const paper = ctx.createLinearGradient(0, 0, w, 0);
  if (side === 'left') {
    paper.addColorStop(0, '#f5eee2');
    paper.addColorStop(0.86, '#efe5d6');
    paper.addColorStop(1, '#d7c9b6'); // spine shadow
  } else {
    paper.addColorStop(0, '#d7c9b6'); // spine shadow
    paper.addColorStop(0.14, '#efe5d6');
    paper.addColorStop(1, '#f5eee2');
  }
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative editorial margin rule
  ctx.strokeStyle = 'rgba(130, 104, 78, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 34, w - 64, h - 68);

  // Helper to draw a framed photo strictly preserving aspect ratio (no stretching)
  const drawMountedPhoto = (
    photo: LoadedPhoto,
    boxX: number,
    boxY: number,
    boxW: number,
    boxH: number,
    tilt = 0,
  ) => {
    const aspect = photo.aspect || 1;
    let drawW = boxW;
    let drawH = boxW / aspect;
    if (drawH > boxH) {
      drawH = boxH;
      drawW = boxH * aspect;
    }
    const cx = boxX + boxW / 2;
    const cy = boxY + boxH / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Soft print shadow
    ctx.fillStyle = 'rgba(42, 28, 18, 0.16)';
    ctx.fillRect(-drawW / 2 - 4, -drawH / 2 + 2, drawW + 12, drawH + 12);

    // Thin crisp white photographic border
    ctx.fillStyle = '#fcfaf6';
    ctx.fillRect(-drawW / 2 - 8, -drawH / 2 - 8, drawW + 16, drawH + 16);

    ctx.drawImage(photo.canvas, -drawW / 2, -drawH / 2, drawW, drawH);

    // Vintage gold photo corner mounts
    ctx.fillStyle = '#b9935a';
    const cs = 14;
    const corners: Array<[number, number, number, number]> = [
      [-drawW / 2 - 8, -drawH / 2 - 8, 1, 1],
      [drawW / 2 + 8, -drawH / 2 - 8, -1, 1],
      [-drawW / 2 - 8, drawH / 2 + 8, 1, -1],
      [drawW / 2 + 8, drawH / 2 + 8, -1, -1],
    ];
    for (const [x0, y0, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + dx * cs, y0);
      ctx.lineTo(x0, y0 + dy * cs);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  if (secondary) {
    // Two-photo collage page (top larger + bottom secondary)
    drawMountedPhoto(primary, 66, 68, w - 132, 330, side === 'left' ? -0.025 : 0.02);
    drawMountedPhoto(secondary, 84, 434, w - 168, 250, side === 'left' ? 0.025 : -0.022);
    ctx.fillStyle = '#5c4b3c';
    ctx.font = 'italic 20px Georgia, "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${primary.date}  ·  ${primary.caption}`, w / 2, 728);
  } else {
    // Single hero print layout
    drawMountedPhoto(primary, 66, 108, w - 132, 490, side === 'left' ? -0.015 : 0.015);
    ctx.fillStyle = '#4e3f32';
    ctx.font = '600 24px "Noto Serif SC", "PingFang SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(primary.caption, w / 2, 658);
    ctx.fillStyle = '#85715e';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText(primary.date, w / 2, 692);
  }

  // Page folio number
  ctx.fillStyle = 'rgba(110, 90, 72, 0.55)';
  ctx.font = '15px "JetBrains Mono", monospace';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  ctx.fillText(String(pageNumber).padStart(2, '0'), side === 'left' ? 48 : w - 48, h - 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const PAGE_W = 0.285;
const PAGE_H = 0.365;
const NUM_TURNS = 7;

/**
 * Object 2: Hardcover Linen Photo Album resting on the charcoal felt desk mat.
 * Smoothly flips through 7 consecutive arched 3D pages showing 15–30 daily/food photos!
 */
export const FlipAlbum: React.FC<FlipAlbumProps> = React.memo(({ photos, progressRef, onSelect }) => {
  const linenTex = useMemo(() => createLinenCoverTexture(), []);
  const turningFrontGeoRef = useRef<THREE.PlaneGeometry>(null);
  const turningBackGeoRef = useRef<THREE.PlaneGeometry>(null);
  const lastTurnStateRef = useRef({ rawIdx: -1, easedFrac: -1 });

  const leftPageMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightPageMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const turnFrontMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const turnBackMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const turnMeshGroupRef = useRef<THREE.Group>(null);

  // Pre-build 8 spreads (16 sides, up to 24+ photos displayed across turns!)
  const pageTextures = useMemo(() => {
    const safePhotos = photos.length > 0 ? photos : [];
    if (safePhotos.length === 0) return { lefts: [] as THREE.CanvasTexture[], rights: [] as THREE.CanvasTexture[] };

    const lefts: THREE.CanvasTexture[] = [];
    const rights: THREE.CanvasTexture[] = [];
    let cursor = 0;

    for (let spread = 0; spread <= NUM_TURNS; spread++) {
      const l1 = safePhotos[cursor % safePhotos.length];
      cursor++;
      const l2 = safePhotos.length >= 16 && spread % 2 === 0 ? safePhotos[cursor++ % safePhotos.length] : undefined;
      lefts.push(renderAlbumPageTexture(l1, l2, spread * 2 + 1, 'left'));

      const r1 = safePhotos[cursor % safePhotos.length];
      cursor++;
      const r2 = safePhotos.length >= 16 && spread % 2 === 1 ? safePhotos[cursor++ % safePhotos.length] : undefined;
      rights.push(renderAlbumPageTexture(r1, r2, spread * 2 + 2, 'right'));
    }

    return { lefts, rights };
  }, [photos]);

  useEffect(() => {
    return () => {
      pageTextures.lefts.forEach((t) => t.dispose());
      pageTextures.rights.forEach((t) => t.dispose());
    };
  }, [pageTextures]);

  useEffect(() => {
    return () => {
      linenTex.dispose();
    };
  }, [linenTex]);

  // Curved silk ribbon bookmark geometry
  const ribbonGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.002, 0.036, 0.04),
      new THREE.Vector3(0.015, 0.032, 0.16),
      new THREE.Vector3(0.032, 0.018, 0.215),
      new THREE.Vector3(0.048, 0.005, 0.255),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.0042, 6, false);
  }, []);

  useEffect(() => {
    return () => ribbonGeo.dispose();
  }, [ribbonGeo]);

  // Animate continuous smooth 3D arched page turning driven by timeline progress
  useFrame(() => {
    if (pageTextures.lefts.length === 0) return;

    const beats = getStoryBeats(progressRef.current);
    const totalCycle = beats.albumTurnProgress * NUM_TURNS;
    const rawIdx = Math.min(NUM_TURNS - 1, Math.floor(totalCycle));
    const localFrac = totalCycle >= NUM_TURNS ? 1 : totalCycle - rawIdx;

    // Smooth ease per individual page turn with a brief micro-pause to appreciate each spread
    const easedFrac =
      localFrac < 0.14
        ? 0
        : localFrac > 0.88
          ? 1
          : ((t) => t * t * (3 - 2 * t))((localFrac - 0.14) / 0.74);

    // Skip expensive vertex deformation & normal recomputation whenever album page angle hasn't changed
    if (
      lastTurnStateRef.current.rawIdx === rawIdx &&
      Math.abs(lastTurnStateRef.current.easedFrac - easedFrac) < 0.0002
    ) {
      return;
    }
    lastTurnStateRef.current.rawIdx = rawIdx;
    lastTurnStateRef.current.easedFrac = easedFrac;

    const spreadIndex = easedFrac >= 1 && rawIdx < NUM_TURNS ? rawIdx + 1 : rawIdx;
    const isTurning = easedFrac > 0.001 && easedFrac < 0.999;

    // Static left & right base pages
    if (leftPageMatRef.current) {
      const tex = pageTextures.lefts[isTurning ? rawIdx : spreadIndex];
      if (leftPageMatRef.current.map !== tex) {
        leftPageMatRef.current.map = tex;
        leftPageMatRef.current.needsUpdate = true;
      }
    }
    if (rightPageMatRef.current) {
      const tex = pageTextures.rights[isTurning ? rawIdx + 1 : spreadIndex];
      if (rightPageMatRef.current.map !== tex) {
        rightPageMatRef.current.map = tex;
        rightPageMatRef.current.needsUpdate = true;
      }
    }

    if (turnMeshGroupRef.current) {
      turnMeshGroupRef.current.visible = isTurning;
    }

    if (isTurning && turningFrontGeoRef.current && turningBackGeoRef.current) {
      // Assign front (old right page) and back (new left page) textures
      if (turnFrontMatRef.current) {
        const frontTex = pageTextures.rights[rawIdx];
        if (turnFrontMatRef.current.map !== frontTex) {
          turnFrontMatRef.current.map = frontTex;
          turnFrontMatRef.current.needsUpdate = true;
        }
      }
      if (turnBackMatRef.current) {
        const backTex = pageTextures.lefts[rawIdx + 1];
        if (turnBackMatRef.current.map !== backTex) {
          turnBackMatRef.current.map = backTex;
          turnBackMatRef.current.needsUpdate = true;
        }
      }

      // Compute graceful flexible paper arch along X as page swings from right (0) -> left (PI)
      const angle = easedFrac * Math.PI;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const archAmp = 0.056 * sinA;

      const updatePageVertices = (geo: THREE.PlaneGeometry, isBack: boolean) => {
        const pos = geo.attributes.position as THREE.BufferAttribute;
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const uRaw = uv.getX(i); // 0..1 across page width
          // For front face u=0 is spine, u=1 is outer edge; for back face mirrored u=1 is spine
          const u = isBack ? 1 - uRaw : uRaw;
          const v = uv.getY(i) - 0.5;

          const radial = u * PAGE_W;
          const bend = Math.sin(u * Math.PI) * archAmp;
          // Slightly lag outer edge during flip for silky realistic paper physics
          const localAngle = angle - Math.sin(u * Math.PI * 0.5) * 0.22 * sinA;
          const normalOff = isBack ? -0.0006 : 0.0006;
          const px = Math.cos(localAngle) * radial - Math.sin(localAngle) * normalOff;
          const py = Math.sin(localAngle) * radial + bend + Math.cos(localAngle) * normalOff;
          const pz = -v * PAGE_H;

          pos.setXYZ(i, px, py, pz);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      };

      updatePageVertices(turningFrontGeoRef.current, false);
      updatePageVertices(turningBackGeoRef.current, true);
    }
  });

  return (
    <group
      name="hardcover-flip-album"
      position={[-0.08, 0.008, 0.24]}
      rotation={[0, 0.08, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Left & Right linen hardcover boards */}
      <RoundedBox
        args={[PAGE_W + 0.026, 0.012, PAGE_H + 0.026]}
        radius={0.004}
        smoothness={3}
        position={[-(PAGE_W / 2 + 0.014), 0.006, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={linenTex} roughness={0.84} />
      </RoundedBox>
      <RoundedBox
        args={[PAGE_W + 0.026, 0.012, PAGE_H + 0.026]}
        radius={0.004}
        smoothness={3}
        position={[PAGE_W / 2 + 0.014, 0.006, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={linenTex} roughness={0.84} />
      </RoundedBox>

      {/* Curved central cloth spine + subtle gold-foil spine accent */}
      <mesh position={[0, 0.007, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, PAGE_H + 0.024, 18, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#4f372d" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.005, PAGE_H / 2 + 0.013]}>
        <boxGeometry args={[0.024, 0.004, 0.004]} />
        <meshStandardMaterial color="#d8b06c" roughness={0.32} metalness={0.85} />
      </mesh>

      {/* Left & Right thick cream paper page blocks */}
      <RoundedBox
        args={[PAGE_W, 0.022, PAGE_H]}
        radius={0.003}
        smoothness={2}
        position={[-(PAGE_W / 2 + 0.004), 0.022, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#e8decb" roughness={0.88} />
      </RoundedBox>
      <RoundedBox
        args={[PAGE_W, 0.022, PAGE_H]}
        radius={0.003}
        smoothness={2}
        position={[PAGE_W / 2 + 0.004, 0.022, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#e8decb" roughness={0.88} />
      </RoundedBox>

      {/* Static Left Open Page */}
      <mesh position={[-(PAGE_W / 2 + 0.004), 0.0342, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[PAGE_W, PAGE_H]} />
        <meshStandardMaterial ref={leftPageMatRef} map={pageTextures.lefts[0] ?? null} roughness={0.68} />
      </mesh>

      {/* Static Right Open Page */}
      <mesh position={[PAGE_W / 2 + 0.004, 0.0342, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[PAGE_W, PAGE_H]} />
        <meshStandardMaterial ref={rightPageMatRef} map={pageTextures.rights[0] ?? null} roughness={0.68} />
      </mesh>

      {/* Animated Curved 3D Turning Page (Front + Back mesh sharing live arch deformation) */}
      <group ref={turnMeshGroupRef} position={[0, 0.0355, 0]} visible={false}>
        <mesh castShadow>
          <planeGeometry ref={turningFrontGeoRef} args={[PAGE_W, PAGE_H, 16, 1]} />
          <meshStandardMaterial ref={turnFrontMatRef} map={pageTextures.rights[0] ?? null} roughness={0.64} side={THREE.FrontSide} />
        </mesh>
        <mesh castShadow>
          <planeGeometry ref={turningBackGeoRef} args={[PAGE_W, PAGE_H, 16, 1]} />
          <meshStandardMaterial ref={turnBackMatRef} map={pageTextures.lefts[1] ?? pageTextures.lefts[0] ?? null} roughness={0.64} side={THREE.FrontSide} />
        </mesh>
      </group>

      {/* Crimson silk bookmark ribbon draped over bottom edge */}
      <mesh geometry={ribbonGeo} castShadow>
        <meshStandardMaterial color="#9e3b3b" roughness={0.55} />
      </mesh>
    </group>
  );
});
