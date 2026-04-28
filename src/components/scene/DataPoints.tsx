import { Html } from '@react-three/drei';
import { useState } from 'react';
import type { Coords, Source } from '@/db/schema';
import { POINT_BASE_SIZE, SCENE_SCALE } from './constants';

export interface ScenePoint {
  id: string;
  source: Source;
  coords: Coords;
  label?: string;
}

interface Props {
  points: ScenePoint[];
  highlightedId?: string;
  isDark?: boolean;
  onHover?: (id: string | null) => void;
}

export function DataPoints({ points, highlightedId, isDark, onHover }: Props) {
  return (
    <>
      {points.map((p) => (
        <DataPoint
          key={p.id}
          point={p}
          highlighted={highlightedId === p.id}
          isDark={isDark}
          onHover={onHover}
        />
      ))}
    </>
  );
}

function DataPoint({
  point,
  highlighted,
  isDark,
  onHover,
}: {
  point: ScenePoint;
  highlighted?: boolean;
  isDark?: boolean;
  onHover?: (id: string | null) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [x, y, z] = scale(point.coords);
  const color = isDark ? '#e6e6e6' : '#333';
  const opacity = highlighted || hovered ? 1 : 0.55;
  const size = highlighted ? POINT_BASE_SIZE * 1.4 : POINT_BASE_SIZE;

  const handleHover = (flag: boolean) => {
    setHovered(flag);
    onHover?.(flag ? point.id : null);
  };

  return (
    <group position={[x, y, z]}>
      {point.source === 'self' ? (
        <mesh onPointerOver={() => handleHover(true)} onPointerOut={() => handleHover(false)}>
          <sphereGeometry args={[size, 20, 20]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} />
        </mesh>
      ) : (
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          onPointerOver={() => handleHover(true)}
          onPointerOut={() => handleHover(false)}
        >
          <torusGeometry args={[size * 1.25, size * 0.22, 12, 24]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} />
        </mesh>
      )}
      {(hovered || highlighted) && point.label && (
        <Html center distanceFactor={8} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded-full bg-background/90 px-2 py-1 text-[10px] text-foreground shadow">
            {point.label}
          </div>
        </Html>
      )}
    </group>
  );
}

export function scale(c: Coords): [number, number, number] {
  return [c.x * SCENE_SCALE, c.y * SCENE_SCALE, c.z * SCENE_SCALE];
}
