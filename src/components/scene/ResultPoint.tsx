import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import type { Coords, Source } from '@/db/schema';
import { RESULT_POINT_SIZE, SCENE_SCALE } from './constants';

interface Props {
  coords: Coords;
  source: Source;
  accentColor?: string;
}

/**
 * The focal point for the current user's result. Pulses softly, shoots a
 * halo-tinted point light, and drops dashed shadow lines onto each of the
 * three principal coordinate planes so the depth is readable at a glance.
 */
export function ResultPoint({ coords, source, accentColor = '#4c6ef5' }: Props) {
  const group = useRef<Group | null>(null);
  const [x, y, z] = [coords.x * SCENE_SCALE, coords.y * SCENE_SCALE, coords.z * SCENE_SCALE];

  useFrame(({ clock }) => {
    if (!group.current) return;
    const t = clock.getElapsedTime();
    const pulse = 1 + Math.sin(t * 2) * 0.06;
    group.current.scale.setScalar(pulse);
  });

  return (
    <group>
      <group position={[x, y, z]} ref={group}>
        {source === 'self' ? (
          <mesh>
            <sphereGeometry args={[RESULT_POINT_SIZE, 32, 32]} />
            <meshBasicMaterial color={accentColor} />
          </mesh>
        ) : (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[RESULT_POINT_SIZE * 1.25, RESULT_POINT_SIZE * 0.2, 16, 32]} />
            <meshBasicMaterial color={accentColor} />
          </mesh>
        )}
        <pointLight color={accentColor} intensity={0.8} distance={2.5} />
      </group>

      {/* Dashed projection lines to three coordinate planes */}
      <Line
        points={[
          [x, y, z],
          [x, y, 0],
        ]}
        color={accentColor}
        lineWidth={1}
        dashed
        dashSize={0.05}
        gapSize={0.05}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [x, y, z],
          [x, 0, z],
        ]}
        color={accentColor}
        lineWidth={1}
        dashed
        dashSize={0.05}
        gapSize={0.05}
        transparent
        opacity={0.55}
      />
      <Line
        points={[
          [x, y, z],
          [0, y, z],
        ]}
        color={accentColor}
        lineWidth={1}
        dashed
        dashSize={0.05}
        gapSize={0.05}
        transparent
        opacity={0.55}
      />

      {/* Plane markers (tiny rings) at projection endpoints */}
      <mesh position={[x, y, 0]} rotation={[0, 0, 0]}>
        <ringGeometry args={[0.025, 0.04, 16]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.6} />
      </mesh>
      <mesh position={[x, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.025, 0.04, 16]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.6} />
      </mesh>
      <mesh position={[0, y, z]} rotation={[0, Math.PI / 2, 0]}>
        <ringGeometry args={[0.025, 0.04, 16]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}
