import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import type { Coords, Source } from '@/db/schema';
import { useTheme } from '@/hooks/useTheme';
import { Axes } from './Axes';
import { DataPoints, type ScenePoint } from './DataPoints';
import { OctantGrid } from './OctantGrid';
import { ResultPoint } from './ResultPoint';

interface Props {
  points: ScenePoint[];
  highlightedId?: string;
  resultCoords?: Coords;
  resultSource?: Source;
  onHover?: (id: string | null) => void;
}

export function Scene({ points, highlightedId, resultCoords, resultSource, onHover }: Props) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [5, 4, 6], fov: 45 }}
      gl={{ antialias: true }}
      className="touch-none"
    >
      <ambientLight intensity={0.7} />
      <hemisphereLight
        intensity={0.4}
        color={isDark ? '#ffffff' : '#f4f4f4'}
        groundColor={isDark ? '#050505' : '#cccccc'}
      />
      <OctantGrid isDark={isDark} />
      <Axes isDark={isDark} />
      <DataPoints points={points} highlightedId={highlightedId} isDark={isDark} onHover={onHover} />
      {resultCoords && resultSource && <ResultPoint coords={resultCoords} source={resultSource} />}
      <OrbitControls
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={3}
        maxDistance={14}
      />
    </Canvas>
  );
}
