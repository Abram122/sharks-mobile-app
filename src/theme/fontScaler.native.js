// Native-safe no-op implementation — no monkey-patching
let currentFontScale = 1.0;

export const setGlobalFontScale = (scale) => {
  if (typeof scale === 'number' && !isNaN(scale) && scale > 0) {
    currentFontScale = scale;
  }
};

export const getGlobalFontScale = () => currentFontScale;
