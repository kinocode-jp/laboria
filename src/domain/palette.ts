import type { Cell, LaborKind } from "./types";

export const BIOME_COLOR: Record<LaborKind | "barren", [number, number, number]> = {
  barren: [1, 0.73, 0.22],
  forest: [0.13, 0.86, 0.36],
  city: [1, 0.32, 0.14],
  wasteland: [0.66, 0.36, 0.96],
  ocean: [0.03, 0.63, 0.98],
};

export const BIOME_GLOW: Record<LaborKind | "barren", string> = {
  barren: "#ffba38",
  forest: "#21db5c",
  city: "#ff5224",
  wasteland: "#a85cf5",
  ocean: "#08a1fa",
};

export function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function cellColor(cell: Cell): [number, number, number] {
  const energy = cell.forest + cell.city + cell.wasteland + cell.ocean;
  if (energy < 24) return BIOME_COLOR.barren;
  const wForest = cell.forest / energy;
  const wCity = cell.city / energy;
  const wWaste = cell.wasteland / energy;
  const wOcean = cell.ocean / energy;
  const mixed: [number, number, number] = [
    BIOME_COLOR.forest[0] * wForest + BIOME_COLOR.city[0] * wCity + BIOME_COLOR.wasteland[0] * wWaste + BIOME_COLOR.ocean[0] * wOcean,
    BIOME_COLOR.forest[1] * wForest + BIOME_COLOR.city[1] * wCity + BIOME_COLOR.wasteland[1] * wWaste + BIOME_COLOR.ocean[1] * wOcean,
    BIOME_COLOR.forest[2] * wForest + BIOME_COLOR.city[2] * wCity + BIOME_COLOR.wasteland[2] * wWaste + BIOME_COLOR.ocean[2] * wOcean,
  ];
  // ~800 tokens should already read as a clear biome patch, not a faint tint.
  const intensity = Math.min(1, Math.log10(energy + 10) / 2.85);
  return mix(BIOME_COLOR.barren, mixed, 0.7 + 0.3 * intensity);
}

export function rgbCss(rgb: [number, number, number]): string {
  const r = Math.round(rgb[0] * 255);
  const g = Math.round(rgb[1] * 255);
  const b = Math.round(rgb[2] * 255);
  return `rgb(${r}, ${g}, ${b})`;
}
