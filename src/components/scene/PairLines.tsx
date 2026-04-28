import { Line } from '@react-three/drei';
import { SCENE_SCALE } from './constants';
import type { ScenePoint } from './DataPoints';

interface Pair {
  id: string;
  self: ScenePoint;
  observer: ScenePoint;
}

interface Props {
  pairs: Pair[];
  isDark?: boolean;
}

export function PairLines({ pairs, isDark }: Props) {
  const color = isDark ? '#888' : '#555';
  return (
    <>
      {pairs.map((p) => (
        <Line
          key={p.id}
          points={[scalePoint(p.self), scalePoint(p.observer)]}
          color={color}
          lineWidth={0.8}
          dashed
          dashSize={0.08}
          gapSize={0.08}
          transparent
          opacity={0.55}
        />
      ))}
    </>
  );
}

function scalePoint(p: ScenePoint): [number, number, number] {
  return [p.coords.x * SCENE_SCALE, p.coords.y * SCENE_SCALE, p.coords.z * SCENE_SCALE];
}

export type { Pair };
