import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { sampleCameraPose, type DurationPreset } from '../../utils/timeline';

export interface CameraJumpCommand {
  nonce: number;
  progress: number;
  instant?: boolean;
}

interface CameraDirectorProps {
  isPlaying: boolean;
  isExporting: boolean;
  isOfflineStepping?: boolean;
  duration: DurationPreset;
  progressRef: React.MutableRefObject<number>;
  jumpCommand: CameraJumpCommand | null;
  onProgressSync: (progress: number) => void;
  onCruiseFinish: () => void;
}

/**
 * Dual-mode cinematic camera rig:
 * - Auto-Director One-Take mode (Space / WebM export): silky Catmull-Rom spline glide along all 7 stops.
 * - Interactive Preview mode: damped OrbitControls with strict polar & azimuth bounds (never clips under desk or behind wall),
 *   plus smooth glide transitions whenever the user clicks a desk object or drags the progress bar.
 */
export const CameraDirector: React.FC<CameraDirectorProps> = ({
  isPlaying,
  isExporting,
  isOfflineStepping = false,
  duration,
  progressRef,
  jumpCommand,
  onProgressSync,
  onCruiseFinish,
}) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  // Smooth transition target when jumping to a station or scrubbing in paused mode
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const desiredFovRef = useRef(38);
  const isGlidingToJumpRef = useRef(false);
  const lastSyncTimeRef = useRef(0);
  const userDraggingRef = useRef(false);

  // Initial pose on mount (zero black frame, frame 0 starts immediately in establishing crane position)
  useEffect(() => {
    const initial = sampleCameraPose(progressRef.current);
    camera.position.copy(initial.position);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = initial.fov;
      camera.updateProjectionMatrix();
    }
    if (controlsRef.current) {
      controlsRef.current.target.copy(initial.target);
      controlsRef.current.update();
    } else {
      camera.lookAt(initial.target);
    }
  }, [camera, progressRef]);

  // Handle jump commands (quick station buttons, object clicks, timeline scrubbing, cover frame)
  useEffect(() => {
    if (!jumpCommand) return;
    const pose = sampleCameraPose(jumpCommand.progress);
    desiredPosRef.current.copy(pose.position);
    desiredTargetRef.current.copy(pose.target);
    desiredFovRef.current = pose.fov;

    if (jumpCommand.instant) {
      camera.position.copy(pose.position);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      if (controlsRef.current) {
        controlsRef.current.target.copy(pose.target);
        controlsRef.current.update();
      } else {
        camera.lookAt(pose.target);
      }
      isGlidingToJumpRef.current = false;
    } else {
      userDraggingRef.current = false;
      isGlidingToJumpRef.current = true;
    }
  }, [jumpCommand, camera]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const persp = camera instanceof THREE.PerspectiveCamera ? camera : null;

    if (isOfflineStepping) {
      isGlidingToJumpRef.current = false;
      const pose = sampleCameraPose(progressRef.current);
      camera.position.copy(pose.position);
      if (controlsRef.current) {
        controlsRef.current.target.copy(pose.target);
        camera.lookAt(pose.target);
      } else {
        camera.lookAt(pose.target);
      }
      if (persp && Math.abs(persp.fov - pose.fov) > 0.005) {
        persp.fov = pose.fov;
        persp.updateProjectionMatrix();
      }
      return;
    }

    if (isPlaying || isExporting) {
      isGlidingToJumpRef.current = false;
      // Advance normalized timeline deterministically
      const next = Math.min(1, progressRef.current + delta / duration);
      progressRef.current = next;

      const pose = sampleCameraPose(next);
      // Ultra-silky cinematic camera tracking (frame-accurate during export, micro-damped during live cruise)
      const followRate = isExporting ? 1 : Math.min(1, delta * 9.5);
      camera.position.lerp(pose.position, followRate);

      if (controlsRef.current) {
        controlsRef.current.target.lerp(pose.target, followRate);
        camera.lookAt(controlsRef.current.target);
      } else {
        camera.lookAt(pose.target);
      }

      if (persp && Math.abs(persp.fov - pose.fov) > 0.01) {
        persp.fov = THREE.MathUtils.lerp(persp.fov, pose.fov, followRate);
        persp.updateProjectionMatrix();
      }

      // Sync React subtitle / HUD state at ~20Hz (eliminates excessive React DOM diffing)
      const elapsed = state.clock.elapsedTime;
      if (elapsed - lastSyncTimeRef.current > 0.05 || next >= 1) {
        lastSyncTimeRef.current = elapsed;
        onProgressSync(next);
      }

      if (next >= 1) {
        onCruiseFinish();
      }
      return;
    }

    // Paused mode: smooth glide toward requested jump target until user grabs OrbitControls
    if (isGlidingToJumpRef.current && !userDraggingRef.current) {
      const rate = Math.min(1, delta * 5.8);
      camera.position.lerp(desiredPosRef.current, rate);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(desiredTargetRef.current, rate);
        controlsRef.current.update();
      }
      if (persp) {
        persp.fov = THREE.MathUtils.lerp(persp.fov, desiredFovRef.current, rate);
        persp.updateProjectionMatrix();
      }
      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.008 &&
        (!controlsRef.current || controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.008)
      ) {
        isGlidingToJumpRef.current = false;
      }
    } else if (controlsRef.current) {
      // Clamp OrbitControls target gently inside desk bounds (Drei's OrbitControls already calls .update() once per frame)
      controlsRef.current.target.x = THREE.MathUtils.clamp(controlsRef.current.target.x, -1.85, 1.85);
      controlsRef.current.target.y = THREE.MathUtils.clamp(controlsRef.current.target.y, 0.02, 1.65);
      controlsRef.current.target.z = THREE.MathUtils.clamp(controlsRef.current.target.z, -0.92, 1.05);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isPlaying && !isExporting && !isOfflineStepping}
      enableDamping
      dampingFactor={0.065}
      rotateSpeed={0.62}
      zoomSpeed={0.75}
      panSpeed={0.55}
      minDistance={0.58}
      maxDistance={4.35}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.465}
      minAzimuthAngle={-Math.PI * 0.44}
      maxAzimuthAngle={Math.PI * 0.44}
      onStart={() => {
        userDraggingRef.current = true;
        isGlidingToJumpRef.current = false;
      }}
      onEnd={() => {
        userDraggingRef.current = false;
      }}
    />
  );
};
