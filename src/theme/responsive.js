/**
 * Responsive scaling utilities for the Sharks mobile app.
 *
 * Screens are designed around a 390px wide baseline (iPhone 14 / typical modern phone).
 * All values scale proportionally on larger screens (e.g. Galaxy S24 Ultra = 412px+).
 *
 * Usage:
 *   import { scale, verticalScale, moderateScale, rs, rf } from '../theme/responsive';
 *
 *   style={{ fontSize: rf(16), padding: rs(12), height: verticalScale(48) }}
 */
import { Dimensions } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Baseline dimensions (iPhone 14 / standard modern phone)
const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

/**
 * Horizontal scale — use for widths, horizontal padding/margin, icon sizes.
 * Scales linearly with screen width.
 */
export const scale = (size) => (SCREEN_WIDTH / BASE_WIDTH) * size;

/**
 * Vertical scale — use for heights, vertical padding/margin.
 * Scales linearly with screen height.
 */
export const verticalScale = (size) => (SCREEN_HEIGHT / BASE_HEIGHT) * size;

/**
 * Moderate scale — use for font sizes and values that shouldn't scale too aggressively.
 * `factor` controls how much scaling is applied (default 0.5 = 50% of full scale).
 */
export const moderateScale = (size, factor = 0.5) =>
  size + (scale(size) - size) * factor;

/**
 * rs = Responsive Spacing — shorthand for moderateScale with factor 0.4
 * Use for padding, margin, gap values.
 */
export const rs = (size) => moderateScale(size, 0.4);

let appFontScale = 1.0;

export const setAppFontScale = (scale) => {
  if (typeof scale === 'number' && !isNaN(scale) && scale > 0) {
    appFontScale = scale;
  }
};

export const getAppFontScale = () => appFontScale;

/**
 * rf = Responsive Font — shorthand for moderateScale with factor 0.3
 * Scaled dynamically by user-configured appFontScale.
 */
export const rf = (size) => Math.round(moderateScale(size, 0.3) * appFontScale);

/**
 * ri = Responsive Icon — scales icons moderately.
 */
export const ri = (size) => moderateScale(size, 0.35);

/** Current screen width (useful for percentage-based calculations). */
export const screenWidth = SCREEN_WIDTH;
export const screenHeight = SCREEN_HEIGHT;

/** True if the device is a tablet (width >= 600). */
export const isTablet = SCREEN_WIDTH >= 600;

/** True if the device is a large phone (width >= 400). */
export const isLargePhone = SCREEN_WIDTH >= 400 && SCREEN_WIDTH < 600;

export default {
  scale,
  verticalScale,
  moderateScale,
  rs,
  rf,
  ri,
  screenWidth,
  screenHeight,
  isTablet,
  isLargePhone,
};
