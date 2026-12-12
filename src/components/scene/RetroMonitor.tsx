import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import type { LoadedPhoto } from '../../utils/photoManager';
import { DESK_2026, getEffectiveStats } from '../../data/desk2026';
import { getSimTime } from '../../utils/simClock';

interface RetroMonitorProps {
  workPhotos: LoadedPhoto[];
  publicSafeMode: boolean;
  progressRef: React.MutableRefObject<number>;
  onSelect: () => void;
}

/**
 * Object 3: Sculpted Retro Minimalist Desktop Monitor + Compact 65% Mechanical Keyboard (Instanced keycaps).
 * Screen uses a dirty-checked CanvasTexture (768×480, no mipmap stalls) so static slide holds cost 0.00ms!
 */
export const RetroMonitor: React.FC<RetroMonitorProps> = React.memo(
  ({ workPhotos, publicSafeMode, progressRef, onSelect }) => {
    const keycapsInstRef = useRef<THREE.InstancedMesh>(null);
    const lastStateKeyRef = useRef('');

    const screenObj = useMemo(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 480;
      const ctx = canvas.getContext('2d')!;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      return { canvas, ctx, texture };
    }, []);

    useEffect(() => {
      return () => {
        screenObj.texture.dispose();
      };
    }, [screenObj]);

    const effectiveStats = useMemo(() => getEffectiveStats(publicSafeMode), [publicSafeMode]);

    // Curved sculptural aluminum monitor stand neck via ExtrudeGeometry
    const { standNeckGeo, keycapUnitGeo } = useMemo(() => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.012, 0);
      shape.lineTo(0.012, 0);
      shape.quadraticCurveTo(0.018, 0.12, 0.036, 0.22);
      shape.lineTo(0.014, 0.23);
      shape.quadraticCurveTo(-0.006, 0.12, -0.012, 0);
      const neck = new THREE.ExtrudeGeometry(shape, {
        depth: 0.095,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 2,
      });
      neck.translate(0, 0, -0.0475);
      neck.rotateY(Math.PI / 2);

      // Shared tapered unit keycap geometry scaled per instance (1 draw call for all 42 keys!)
      const kc = new THREE.BoxGeometry(1, 0.011, 0.02);
      return { standNeckGeo: neck, keycapUnitGeo: kc };
    }, []);

    useEffect(() => {
      return () => {
        standNeckGeo.dispose();
        keycapUnitGeo.dispose();
      };
    }, [standNeckGeo, keycapUnitGeo]);

    // Compact mechanical keycap coordinates
    const keyRows = useMemo(() => {
      const keys: Array<{ x: number; z: number; w: number; color: THREE.Color }> = [];
      const rows = [
        { z: -0.042, count: 12, w: 0.022 },
        { z: -0.014, count: 12, w: 0.022 },
        { z: 0.014, count: 11, w: 0.023 },
        { z: 0.042, count: 7, w: 0.024 },
      ];
      rows.forEach((r, rIdx) => {
        const span = 0.31;
        for (let c = 0; c < r.count; c++) {
          const isSpace = rIdx === 3 && c === 3;
          const kw = isSpace ? 0.115 : r.w;
          const x = isSpace ? 0 : -span / 2 + (c + 0.5) * (span / r.count);
          const hex =
            c === 0 && rIdx === 0
              ? '#c96f4a'
              : c === r.count - 1 && rIdx === 2
                ? '#d4a65a'
                : '#dfd6c7';
          keys.push({ x, z: r.z, w: kw, color: new THREE.Color(hex) });
        }
      });
      return keys;
    }, []);

    useLayoutEffect(() => {
      if (!keycapsInstRef.current) return;
      const dummy = new THREE.Object3D();
      keyRows.forEach((k, idx) => {
        dummy.position.set(k.x, 0.015, k.z);
        dummy.scale.set(k.w, 1, 1);
        dummy.updateMatrix();
        keycapsInstRef.current!.setMatrixAt(idx, dummy.matrix);
        keycapsInstRef.current!.setColorAt(idx, k.color);
      });
      keycapsInstRef.current.instanceMatrix.needsUpdate = true;
      if (keycapsInstRef.current.instanceColor) keycapsInstRef.current.instanceColor.needsUpdate = true;
    }, [keyRows]);

    useFrame((state) => {
      const now = getSimTime(state.clock.elapsedTime);
      const count = workPhotos.length;

      let idxA = 0;
      let idxB = 0;
      let blend = 0;
      if (count > 0) {
        const timelineSlide = Math.max(0, (progressRef.current - 0.54) / 0.14) * Math.min(count, 5);
        const cycle = timelineSlide + now * 0.26;
        idxA = Math.floor(cycle) % count;
        idxB = (idxA + 1) % count;
        const frac = cycle - Math.floor(cycle);
        blend = frac > 0.82 ? (frac - 0.82) / 0.18 : 0;
      }

      // Quantize crossfade to 16 steps; during the 82% static hold phase blendStep===0 -> ZERO redraws & ZERO GPU uploads!
      const blendStep = blend > 0.005 ? Math.max(1, Math.round(blend * 16)) : 0;
      const stateKey = `${publicSafeMode ? 1 : 0}-${count}-${idxA}-${blendStep}-${workPhotos[0]?.id ?? ''}`;
      if (stateKey === lastStateKeyRef.current) return;
      lastStateKeyRef.current = stateKey;

      const { ctx, canvas, texture } = screenObj;
      const S = 0.75; // scale factor relative to 1024x640 layout
      ctx.save();
      ctx.setTransform(S, 0, 0, S, 0, 0);

      const w = 1024;
      const h = 640;

      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#13161e');
      bg.addColorStop(1, '#1a181c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255, 244, 228, 0.05)';
      ctx.fillRect(0, 0, w, 42);

      ['#e57a6b', '#e8ba66', '#6da87e'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(24 + i * 20, 21, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = 'rgba(246, 236, 222, 0.72)';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`MEMORY_OS // 2026 RECAP · ${publicSafeMode ? 'PUBLIC' : 'FULL'}`, 94, 26);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#f3c37b';
      ctx.fillText(DESK_2026.profile.keywords.join(' · '), w - 24, 26);

      const panelX = 24;
      const panelY = 62;
      const panelW = 568;
      const panelH = 550;

      ctx.fillStyle = 'rgba(255, 248, 238, 0.04)';
      ctx.beginPath();
      ctx.roundRect(panelX, panelY, panelW, panelH, 16);
      ctx.fill();

      if (count > 0) {
        const effBlend = blendStep / 16;
        const drawContained = (photo: LoadedPhoto, alpha: number) => {
          const pad = 22;
          const availW = panelW - pad * 2;
          const availH = panelH - 102;
          const aspect = photo.aspect || 1.5;
          let dw = availW;
          let dh = dw / aspect;
          if (dh > availH) {
            dh = availH;
            dw = dh * aspect;
          }
          const dx = panelX + (panelW - dw) / 2;
          const dy = panelY + 24 + (availH - dh) / 2;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.roundRect(dx, dy, dw, dh, 10);
          ctx.clip();
          ctx.drawImage(photo.canvas, dx, dy, dw, dh);
          ctx.restore();
        };

        drawContained(workPhotos[idxA], 1 - effBlend);
        if (effBlend > 0.01) {
          drawContained(workPhotos[idxB], effBlend);
        }

        const activePhoto = effBlend > 0.5 ? workPhotos[idxB] : workPhotos[idxA];

        ctx.fillStyle = '#f5ece0';
        ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(activePhoto.caption, panelX + 24, panelY + panelH - 42);

        ctx.fillStyle = 'rgba(245, 224, 194, 0.62)';
        ctx.font = '14px "JetBrains Mono", monospace';
        ctx.fillText(
          `${activePhoto.date}  ·  SLIDE ${String(idxA + 1).padStart(2, '0')}/${String(count).padStart(2, '0')}`,
          panelX + 24,
          panelY + panelH - 18,
        );

        const dotCount = Math.min(count, 8);
        for (let d = 0; d < dotCount; d++) {
          const active = d === idxA % dotCount;
          ctx.fillStyle = active ? '#f6c57a' : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.roundRect(panelX + panelW - 24 - (dotCount - d) * 16, panelY + panelH - 28, active ? 12 : 6, 6, 3);
          ctx.fill();
        }
      }

      const sideX = 612;
      const sideW = 388;

      ctx.fillStyle = '#f3c67f';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('2026 ANNUAL SNAPSHOT', sideX + 4, 84);

      effectiveStats.slice(0, 5).forEach((stat, idx) => {
        const cardY = 102 + idx * 102;
        const cardH = 90;

        ctx.fillStyle = idx === 4 ? 'rgba(243, 195, 123, 0.14)' : 'rgba(255, 248, 238, 0.05)';
        ctx.beginPath();
        ctx.roundRect(sideX, cardY, sideW, cardH, 12);
        ctx.fill();

        ctx.strokeStyle = idx === 4 ? 'rgba(243, 195, 123, 0.36)' : 'rgba(255, 248, 238, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = 'rgba(235, 224, 210, 0.68)';
        ctx.font = '500 15px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(stat.label, sideX + 18, cardY + 30);

        ctx.fillStyle = 'rgba(220, 206, 188, 0.56)';
        ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(stat.detail, sideX + 18, cardY + 68);

        ctx.fillStyle = idx === 4 ? '#ffd691' : '#fcf5ea';
        ctx.font = '700 30px "JetBrains Mono", "PingFang SC", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${stat.value}${stat.unit ? ` ${stat.unit}` : ''}`, sideX + sideW - 18, cardY + 42);
      });

      ctx.restore();
      texture.needsUpdate = true;
    });

    return (
      <group
        name="retro-monitor"
        position={[0.66, 0, -0.44]}
        rotation={[0, -0.24, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {/* Weighted rounded aluminum base */}
        <RoundedBox args={[0.26, 0.014, 0.17]} radius={0.006} smoothness={3} position={[0, 0.007, -0.02]} castShadow receiveShadow>
          <meshStandardMaterial color="#d4cabd" roughness={0.34} metalness={0.55} />
        </RoundedBox>

        {/* Curved sculpted stand neck */}
        <mesh geometry={standNeckGeo} position={[0, 0.012, -0.05]} castShadow>
          <meshStandardMaterial color="#cec3b5" roughness={0.32} metalness={0.62} />
        </mesh>

        {/* Rounded retro cream-aluminum display housing */}
        <group position={[0, 0.39, 0.01]} rotation={[-0.045, 0, 0]}>
          <RoundedBox args={[0.74, 0.49, 0.058]} radius={0.024} smoothness={4} castShadow receiveShadow>
            <meshStandardMaterial color="#dcd2c2" roughness={0.42} metalness={0.18} />
          </RoundedBox>
          {/* Recessed dark obsidian screen bezel */}
          <RoundedBox args={[0.69, 0.43, 0.012]} radius={0.01} smoothness={2} position={[0, 0.008, 0.026]}>
            <meshStandardMaterial color="#16171b" roughness={0.32} metalness={0.2} />
          </RoundedBox>
          {/* Dynamic emissive Canvas screen plane */}
          <mesh position={[0, 0.008, 0.033]}>
            <planeGeometry args={[0.664, 0.415]} />
            <meshStandardMaterial
              map={screenObj.texture}
              emissive="#ffffff"
              emissiveMap={screenObj.texture}
              emissiveIntensity={0.76}
              roughness={0.16}
              metalness={0.08}
            />
          </mesh>
          {/* Tiny glowing warm amber power LED */}
          <mesh position={[0.31, -0.218, 0.0295]}>
            <sphereGeometry args={[0.0042, 8, 8]} />
            <meshStandardMaterial color="#ffd791" emissive="#ffb84d" emissiveIntensity={2.8} toneMapped={false} />
          </mesh>
        </group>

        {/* Compact 65% Retro Mechanical Keyboard (1 InstancedMesh for all 42 keycaps!) */}
        <group position={[0, 0.008, 0.25]} rotation={[0.06, 0.04, 0]}>
          <RoundedBox args={[0.365, 0.022, 0.132]} radius={0.009} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#302b28" roughness={0.48} metalness={0.3} />
          </RoundedBox>
          <mesh position={[0.158, 0.017, -0.044]}>
            <cylinderGeometry args={[0.011, 0.012, 0.014, 16]} />
            <meshStandardMaterial color="#d2a862" roughness={0.28} metalness={0.86} />
          </mesh>
          <instancedMesh ref={keycapsInstRef} args={[keycapUnitGeo, undefined, keyRows.length]}>
            <meshStandardMaterial roughness={0.62} />
          </instancedMesh>
        </group>
      </group>
    );
  },
);
