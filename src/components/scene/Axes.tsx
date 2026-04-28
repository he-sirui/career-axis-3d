import { Line, Text } from '@react-three/drei';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Vector3 } from 'three';
import { AXIS_COLORS, AXIS_EXTENSION, SCENE_SCALE } from './constants';

interface AxisDef {
  key: 'x' | 'y' | 'z';
  dir: [number, number, number];
  i18nKey: 'competence' | 'compliance' | 'authenticity';
}

const AXES: AxisDef[] = [
  { key: 'x', dir: [1, 0, 0], i18nKey: 'competence' },
  { key: 'y', dir: [0, 1, 0], i18nKey: 'compliance' },
  { key: 'z', dir: [0, 0, 1], i18nKey: 'authenticity' },
];

export function Axes({ isDark = false }: { isDark?: boolean }) {
  const { t } = useTranslation();
  const textColor = isDark ? '#eaeaea' : '#2a2a2a';
  const subtleColor = isDark ? '#888' : '#555';
  const reach = AXIS_EXTENSION * SCENE_SCALE;

  const segments = useMemo(
    () =>
      AXES.map(({ dir }) => {
        const v = new Vector3(...dir).multiplyScalar(reach);
        return {
          start: v.clone().negate().toArray() as [number, number, number],
          end: v.toArray() as [number, number, number],
        };
      }),
    [reach],
  );

  return (
    <>
      {segments.map((seg, i) => (
        <Line
          key={AXES[i]!.key}
          points={[seg.start, seg.end]}
          color={AXIS_COLORS.axis}
          lineWidth={1}
          transparent
          opacity={0.7}
        />
      ))}
      {AXES.map(({ key, dir, i18nKey }) => {
        const positive = t(`home.axis.${i18nKey}.positive`);
        const negative = t(`home.axis.${i18nKey}.negative`);
        const label = t(`home.axis.${i18nKey}.label`);
        const posPos = new Vector3(...dir).multiplyScalar(reach + 0.2);
        const negPos = new Vector3(...dir).multiplyScalar(-(reach + 0.2));
        return (
          <group key={key}>
            <Text
              position={posPos.toArray()}
              fontSize={0.18}
              color={textColor}
              anchorX="center"
              anchorY="middle"
            >
              {`${label} +`}
            </Text>
            <Text
              position={[posPos.x, posPos.y - 0.18, posPos.z]}
              fontSize={0.12}
              color={subtleColor}
              anchorX="center"
              anchorY="middle"
            >
              {positive}
            </Text>
            <Text
              position={negPos.toArray()}
              fontSize={0.18}
              color={textColor}
              anchorX="center"
              anchorY="middle"
            >
              {`${label} −`}
            </Text>
            <Text
              position={[negPos.x, negPos.y - 0.18, negPos.z]}
              fontSize={0.12}
              color={subtleColor}
              anchorX="center"
              anchorY="middle"
            >
              {negative}
            </Text>
          </group>
        );
      })}
    </>
  );
}
