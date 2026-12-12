import React, { useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { resolveVisiblePhotos, type PhotoCollection } from '../../utils/photoManager';
import type { DurationPreset, SeasonOverride, StationId } from '../../utils/timeline';
import { CameraDirector, type CameraJumpCommand } from './CameraDirector';
import { DeskEnvironment } from './DeskEnvironment';
import { FlipAlbum } from './FlipAlbum';
import { GashaponMachine } from './GashaponMachine';
import { PhotoWall } from './PhotoWall';
import { RetroMonitor } from './RetroMonitor';
import { SeasonWindowAndCalendar } from './SeasonWindowAndCalendar';
import { TicketBoxAndGlobe } from './TicketBoxAndGlobe';
import { VinylPlayer } from './VinylPlayer';

export type RenderQuality = 'smooth' | 'ultra';

interface MemoryDeskSceneProps {
  collection: PhotoCollection;
  publicSafeMode: boolean;
  qualityMode: RenderQuality;
  isPlaying: boolean;
  isExporting: boolean;
  isOfflineStepping?: boolean;
  duration: DurationPreset;
  seasonOverride: SeasonOverride;
  progressRef: React.MutableRefObject<number>;
  jumpCommand: CameraJumpCommand | null;
  onProgressSync: (progress: number) => void;
  onCruiseFinish: () => void;
  onSelectStation: (station: StationId) => void;
  onCanvasReady: (canvas: HTMLCanvasElement) => void;
}

export const MemoryDeskScene: React.FC<MemoryDeskSceneProps> = React.memo(
  ({
    collection,
    publicSafeMode,
    qualityMode,
    isPlaying,
    isExporting,
    isOfflineStepping = false,
    duration,
    seasonOverride,
    progressRef,
    jumpCommand,
    onProgressSync,
    onCruiseFinish,
    onSelectStation,
    onCanvasReady,
  }) => {
    // Resolve privacy-filtered + seamlessly backfilled photos for every desk zone
    const visibleWall = useMemo(
      () => resolveVisiblePhotos(collection.wall, publicSafeMode, Math.min(30, Math.max(24, collection.wall.length))),
      [collection.wall, publicSafeMode],
    );
    const visibleDaily = useMemo(
      () => resolveVisiblePhotos(collection.daily, publicSafeMode, Math.min(30, Math.max(16, collection.daily.length))),
      [collection.daily, publicSafeMode],
    );
    const visibleTravel = useMemo(
      () => resolveVisiblePhotos(collection.travel, publicSafeMode, Math.min(16, Math.max(8, collection.travel.length))),
      [collection.travel, publicSafeMode],
    );
    const visibleWork = useMemo(
      () => resolveVisiblePhotos(collection.work, publicSafeMode, Math.min(15, Math.max(6, collection.work.length))),
      [collection.work, publicSafeMode],
    );
    const visibleAlbumCover = useMemo(
      () => resolveVisiblePhotos(collection.album, publicSafeMode, 1)[0],
      [collection.album, publicSafeMode],
    );

    const handleSelectWall = useCallback(() => onSelectStation('wall'), [onSelectStation]);
    const handleSelectAlbum = useCallback(() => onSelectStation('album'), [onSelectStation]);
    const handleSelectMonitor = useCallback(() => onSelectStation('monitor'), [onSelectStation]);
    const handleSelectTravel = useCallback(() => onSelectStation('travel'), [onSelectStation]);
    const handleSelectGashapon = useCallback(() => onSelectStation('gashapon'), [onSelectStation]);
    const handleSelectVinyl = useCallback(() => onSelectStation('vinyl'), [onSelectStation]);
    const handleSelectCalendar = useCallback(() => onSelectStation('calendar'), [onSelectStation]);

    const exportMinDpr =
      typeof window !== 'undefined' ? Math.min(3, Math.max(1.5, 1920 / Math.max(480, window.innerWidth))) : 2;
    const dprRange: [number, number] | number =
      isExporting || isOfflineStepping
        ? exportMinDpr
        : qualityMode === 'ultra'
          ? [1, 2]
          : [1, 1.35];
    const msaaSamples = qualityMode === 'ultra' && !isOfflineStepping ? 2 : 0;

    return (
      <Canvas
        shadows
        dpr={dprRange}
        camera={{ fov: 39, near: 0.05, far: 40, position: [0.34, 2.24, 3.68] }}
        gl={{
          // Must be false when EffectComposer is active to prevent double MSAA backbuffer allocation
          antialias: false,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
          alpha: false,
          stencil: false,
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          onCanvasReady(gl.domElement);
        }}
      >
        {/* Cozy deep twilight room atmosphere */}
        <color attach="background" args={['#0d0b0d']} />
        <fog attach="fog" args={['#0d0b0d', 11.5, 24]} />

        {/* Warm balanced interior fill lighting */}
        <ambientLight intensity={0.32} color="#f5dfca" />
        <hemisphereLight args={['#ffdcb8', '#241a15', 0.46]} />
        {/* Gentle warm top-right rim light to sculpt the vinyl player, gashapon dome & corkboard frame */}
        <directionalLight position={[2.8, 3.2, 2.4]} intensity={0.54} color="#ffe0ba" />

        {/* Base Desk, Room, Lamp + Dust Motes, Coffee + Steam, Plant */}
        <DeskEnvironment />

        {/* 7 Interactive Story Objects */}
        <PhotoWall photos={visibleWall} onSelect={handleSelectWall} />
        <FlipAlbum photos={visibleDaily} progressRef={progressRef} onSelect={handleSelectAlbum} />
        <RetroMonitor
          workPhotos={visibleWork}
          publicSafeMode={publicSafeMode}
          progressRef={progressRef}
          onSelect={handleSelectMonitor}
        />
        <TicketBoxAndGlobe
          travelPhotos={visibleTravel}
          publicSafeMode={publicSafeMode}
          progressRef={progressRef}
          onSelect={handleSelectTravel}
        />
        <GashaponMachine progressRef={progressRef} onSelect={handleSelectGashapon} />
        <VinylPlayer albumCover={visibleAlbumCover} onSelect={handleSelectVinyl} />
        <SeasonWindowAndCalendar
          progressRef={progressRef}
          seasonOverride={seasonOverride}
          onSelectCalendar={handleSelectCalendar}
        />

        {/* One-Take Camera Director & Damped Preview Controls */}
        <CameraDirector
          isPlaying={isPlaying}
          isExporting={isExporting}
          isOfflineStepping={isOfflineStepping}
          duration={duration}
          progressRef={progressRef}
          jumpCommand={jumpCommand}
          onProgressSync={onProgressSync}
          onCruiseFinish={onCruiseFinish}
        />

        {/* Restrained Cinematic Post-Processing (Bloom on fairy lights/lamp/fireworks + Vignette + ACES Filmic) */}
        <EffectComposer multisampling={msaaSamples}>
          <Bloom mipmapBlur luminanceThreshold={1.06} luminanceSmoothing={0.26} intensity={0.5} levels={5} />
          <Vignette eskil={false} offset={0.24} darkness={0.44} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    );
  },
);
