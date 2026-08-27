import type { Cell, LaborKind } from "./types";

export const BIOME_COLOR: Record<LaborKind | "barren", [number, number, number]> = {
  barren: [0.42, 0.33, 0.27],
  forest: [0.18, 0.62, 0.28],
  city: [0.72, 0.74, 0.78],
  wasteland: [0.72, 0.28, 0.12],
  ocean: [0.08, 0.28, 0.62],
};

export const BIOME_GLOW: Record<LaborKind | "barren", string> = {
  barren: "#6b5344",
  forest: "#3ddc7a",
  city: "#d7dde8",
  wasteland: "#ff6a3d",
  ocean: "#4aa3ff",
};

export function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function cellColor(cell: Cell): [number, number, number] {
  const energy = cell.forest + cell.city + cell.wasteland + cell.ocean;
  if (energy < 40) return BIOME_COLOR.barren;
  const wForest = cell.forest / energy;
  const wCity = cell.city / energy;
  const wWaste = cell.wasteland / energy;
  const wOcean = cell.ocean / energy;
  const mixed: [number, number, number] = [
    BIOME_COLOR.forest[0] * wForest + BIOME_COLOR.city[0] * wCity + BIOME_COLOR.wasteland[0] * wWaste + BIOME_COLOR.ocean[0] * wOcean,
    BIOME_COLOR.forest[1] * wForest + BIOME_COLOR.city[1] * wCity + BIOME_COLOR.wasteland[1] * wWaste + BIOME_COLOR.ocean[1] * wOcean,
    BIOME_COLOR.forest[2] * wForest + BIOME_COLOR.city[2] * wCity + BIOME_COLOR.wasteland[2] * wWaste + BIOME_COLOR.ocean[2] * wOcean,
  ];
  const intensity = Math.min(1, Math.log10(energy + 10) / 4.2);
  return mix(BIOME_COLOR.barren, mixed, 0.35 + 0.65 * intensity);
}

export function rgbCss(rgb: [number, number, number]): string {
  const r = Math.round(rgb[0] * 255);
  const g = Math.round(rgb[1] * 255);
  const b = Math.round(rgb[2] * 255);
  return `rgb(${r}, ${g}, ${b})`;
}
