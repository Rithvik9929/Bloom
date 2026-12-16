// Bloom's palette: Berry Blush, Peony Kiss, Sweet Macaron, Rose Petal, Cotton Candy.
export const BERRY = "#B65A7A";
export const PEONY = "#E0869D";
export const MACARON = "#F5B4C6";
export const PETAL = "#FADDE6";
export const COTTON = "#DCA6B2";
export const INK = "#8A3D5A"; // Berry Blush, deepened for small text

// Label / calendar colours: the pinks first, then Bloom's original label colours.
export const PALETTE = [
  { name: "Berry Blush", value: BERRY },
  { name: "Peony Kiss", value: PEONY },
  { name: "Cotton Candy", value: COTTON },
  { name: "Plum", value: "#944957" },
  { name: "Lavender", value: "#9B7EBD" },
  { name: "Denim", value: "#6A8DB5" },
  { name: "Sky", value: "#5F9EE6" },
  { name: "Forest", value: "#387339" },
  { name: "Leaf", value: "#73BF74" },
  { name: "Butter", value: "#F2D46B" },
  { name: "Peach", value: "#FAC898" },
  { name: "Tangerine", value: "#F19641" },
  { name: "Cherry", value: "#FF5858" },
];

export const DEFAULT_COLOR = PEONY;

export const PRIORITIES = [
  { value: 0, label: "none", mark: "" },
  { value: 1, label: "low", mark: "!" },
  { value: 2, label: "medium", mark: "!!" },
  { value: 3, label: "high", mark: "!!!" },
];

export const nextPaletteColor = (used) =>
  (PALETTE.find((p) => !used.includes(p.value)) || PALETTE[used.length % PALETTE.length]).value;

function toRgb(color) {
  if (!color) return [0, 0, 0];
  const m = color.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  let hex = color.replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** White text on darker colours, berry ink on pale ones (e.g. butter yellow). */
export function textOn(color) {
  const [r, g, b] = toRgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.5 ? INK : "#FFFFFF";
}
