/**
 * Scene-wide constants. Coordinates run in world space scaled by SCENE_SCALE so
 * a value of 1 on an axis maps to SCENE_SCALE world units.
 */
export const SCENE_SCALE = 2.5;
export const AXIS_EXTENSION = 1.15; // how much past ±1 the axes extend
export const POINT_BASE_SIZE = 0.06;
export const RESULT_POINT_SIZE = 0.12;

export const AXIS_COLORS = {
  axis: '#8b8b8b',
  grid: '#e6e6e6',
  gridDark: '#2a2a2a',
  plane: '#c4c4c4',
  accent: '#4c6ef5',
  point: '#333333',
  pointDark: '#e6e6e6',
};
