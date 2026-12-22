// A palette path such as 'success.main' or 'text.disabled' as its colour
export const resolvePaletteColor = (palette, path) =>
  path.split('.').reduce((value, key) => value?.[key], palette);
