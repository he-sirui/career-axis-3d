import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { AXIS_COLORS, SCENE_SCALE } from './constants';

/**
 * Faint grid planes that visually divide the cube into 8 octants.
 * Each plane is rendered as a set of short cross lines so we avoid the overly
 * grid-paper look of GridHelper while still making the subdivisions readable.
 */
export function OctantGrid({ isDark = false }: { isDark?: boolean }) {
  const segments = useMemo(() => buildSegments(), []);
  const color = isDark ? '#3a3a3a' : AXIS_COLORS.grid;

  return (
    <>
      {segments.map((seg) => (
        <Line
          key={segmentKey(seg)}
          points={[seg.a, seg.b]}
          color={color}
          lineWidth={0.6}
          transparent
          opacity={0.45}
        />
      ))}
    </>
  );
}

function segmentKey(seg: { a: [number, number, number]; b: [number, number, number] }): string {
  return `${seg.a.join(',')}->${seg.b.join(',')}`;
}

function buildSegments() {
  const r = SCENE_SCALE;
  const out: { a: [number, number, number]; b: [number, number, number] }[] = [];
  // Bounding box (wireframe)
  const c = [
    [-r, -r, -r],
    [r, -r, -r],
    [r, r, -r],
    [-r, r, -r],
    [-r, -r, r],
    [r, -r, r],
    [r, r, r],
    [-r, r, r],
  ] as [number, number, number][];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  for (const [i, j] of edges) out.push({ a: c[i]!, b: c[j]! });

  // Mid-planes (octant separators). Each plane is described by 4 edges.
  const midEdges: [number, number, number][][] = [
    // XY plane (z=0)
    [
      [-r, -r, 0],
      [r, -r, 0],
      [r, r, 0],
      [-r, r, 0],
    ],
    // XZ plane (y=0)
    [
      [-r, 0, -r],
      [r, 0, -r],
      [r, 0, r],
      [-r, 0, r],
    ],
    // YZ plane (x=0)
    [
      [0, -r, -r],
      [0, r, -r],
      [0, r, r],
      [0, -r, r],
    ],
  ];
  for (const quad of midEdges) {
    for (let i = 0; i < 4; i++) {
      out.push({ a: quad[i]!, b: quad[(i + 1) % 4]! });
    }
  }
  return out;
}
