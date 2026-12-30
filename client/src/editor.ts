// Layer editor model + renderer. Coordinates are fractions of canvas WIDTH
// for both axes, so a layer keeps its shape at any export size; canvas
// height in the same units is size.h / size.w. The same draw routine
// renders the preview and the full-resolution export.

export type SizeKey = "phone" | "desktop" | "square";
export const SIZES: Record<
  SizeKey,
  { w: number; h: number; label: string; orientation: "portrait" | "landscape" | "square" }
> = {
  phone: { w: 1080, h: 1920, label: "Phone · 1080×1920", orientation: "portrait" },
  desktop: { w: 1920, h: 1080, label: "Desktop · 1920×1080", orientation: "landscape" },
  square: { w: 1440, h: 1440, label: "Square · 1440×1440", orientation: "square" },
};

export type LayerKind = "text" | "sticker" | "shape" | "image" | "paint" | "gradient" | "frame";

export interface Layer {
  id: string;
  kind: LayerKind;
  name: string;
  x: number; // center, fraction of width
  y: number; // center, fraction of width
  w: number; // fraction of width
  h: number; // fraction of width
  rotation: number; // degrees
  opacity: number; // 0..1
  visible: boolean;
  // text
  text?: string;
  font?: string;
  color?: string;
  outline?: number; // 0..1
  shadow?: number; // 0..1
  // sticker / shape
  glyph?: string;
  fill?: string;
  // image
  src?: string;
  radius?: number; // 0..0.5 fraction of w
  // paint: points relative to layer box (0..1)
  points?: [number, number][];
  thickness?: number; // fraction of width
  // gradient
  color2?: string;
  angle?: number;
  // frame
  inset?: number; // fraction of width
  lineWidth?: number;
}

export interface Background {
  type: "image" | "gradient" | "solid";
  src: string;
  name: string;
  color: string;
  color2: string;
  angle: number;
  panX: number; // -0.5..0.5 fraction of width
  panY: number;
  zoom: number; // 1..3
  blur: number; // 0..1
  brightness: number; // 0.4..1.6
  contrast: number;
  saturate: number;
  darkenTop: number; // 0..1
  grain: number;
  vignette: number;
  glow: number;
}

export interface Doc {
  bg: Background;
  layers: Layer[];
}

export const defaultBg = (src = "", name = ""): Background => ({
  type: src ? "image" : "gradient",
  src,
  name,
  color: "#16233f",
  color2: "#e4572e",
  angle: 160,
  panX: 0,
  panY: 0,
  zoom: 1,
  blur: 0,
  brightness: 1,
  contrast: 1,
  saturate: 1,
  darkenTop: 0.45,
  grain: 0.12,
  vignette: 0.25,
  glow: 0.3,
});

let uid = 0;
export const newId = () => `l${Date.now().toString(36)}${(uid++).toString(36)}`;

export const FONTS: { id: string; label: string; family: string; weight: number }[] = [
  { id: "archivo", label: "Bold", family: "'Archivo', system-ui, sans-serif", weight: 800 },
  { id: "bebas", label: "Poster", family: "'Bebas Neue', sans-serif", weight: 400 },
  { id: "playfair", label: "Serif", family: "'Playfair Display', Georgia, serif", weight: 700 },
  { id: "caveat", label: "Hand", family: "'Caveat', cursive", weight: 700 },
  { id: "mono", label: "Mono", family: "ui-monospace, Menlo, monospace", weight: 700 },
];

export const STICKERS = [
  "star", "heart", "moon", "sun", "bolt", "sparkle", "ring", "wave",
  "flower", "planet", "arrow", "crown",
] as const;
export const SHAPES = ["circle", "rounded", "arch", "triangle", "diamond", "blob", "bar", "ring-shape"] as const;

type Ctx2D = CanvasRenderingContext2D;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

let noiseCanvas: HTMLCanvasElement | null = null;
function getNoise(): HTMLCanvasElement {
  if (noiseCanvas) return noiseCanvas;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  noiseCanvas = c;
  return c;
}

// ---- glyph paths, drawn in a box of half-size s centered at 0,0 ----
function glyphPath(ctx: Ctx2D, glyph: string, s: number) {
  ctx.beginPath();
  switch (glyph) {
    case "star": {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? s : s * 0.45;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }
    case "heart": {
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 0.72, -s * 0.95, 0, -s * 0.38);
      ctx.bezierCurveTo(s * 0.72, -s * 0.95, s * 1.15, s * 0.1, 0, s * 0.85);
      break;
    }
    case "moon": {
      ctx.arc(0, 0, s, Math.PI * 0.32, Math.PI * 1.68);
      ctx.quadraticCurveTo(s * 0.55, 0, Math.cos(Math.PI * 0.32) * s, Math.sin(Math.PI * 0.32) * s);
      ctx.closePath();
      break;
    }
    case "sun": {
      ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * s * 0.68, Math.sin(a) * s * 0.68);
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      }
      break;
    }
    case "bolt": {
      ctx.moveTo(s * 0.25, -s);
      ctx.lineTo(-s * 0.55, s * 0.18);
      ctx.lineTo(-s * 0.02, s * 0.18);
      ctx.lineTo(-s * 0.25, s);
      ctx.lineTo(s * 0.55, -s * 0.18);
      ctx.lineTo(s * 0.02, -s * 0.18);
      ctx.closePath();
      break;
    }
    case "sparkle": {
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.14, -s * 0.14, s, 0);
      ctx.quadraticCurveTo(s * 0.14, s * 0.14, 0, s);
      ctx.quadraticCurveTo(-s * 0.14, s * 0.14, -s, 0);
      ctx.quadraticCurveTo(-s * 0.14, -s * 0.14, 0, -s);
      break;
    }
    case "ring": {
      ctx.arc(0, 0, s * 0.82, 0, Math.PI * 2);
      ctx.moveTo(s * 0.52, 0);
      ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2, true);
      break;
    }
    case "wave": {
      ctx.moveTo(-s, s * 0.25);
      ctx.bezierCurveTo(-s * 0.5, -s * 0.55, -s * 0.1, s * 0.55, s * 0.35, -s * 0.05);
      ctx.bezierCurveTo(s * 0.65, -s * 0.45, s * 0.85, -s * 0.2, s, -s * 0.35);
      ctx.lineTo(s, s * 0.05);
      ctx.bezierCurveTo(s * 0.8, s * 0.3, s * 0.6, s * 0.15, s * 0.32, s * 0.42);
      ctx.bezierCurveTo(-s * 0.15, s * 0.95, -s * 0.55, s * 0.05, -s, s * 0.65);
      ctx.closePath();
      break;
    }
    case "flower": {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * s * 0.55 + s * 0.42, Math.sin(a) * s * 0.55);
        ctx.arc(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.42, 0, Math.PI * 2);
      }
      break;
    }
    case "planet": {
      ctx.arc(0, 0, s * 0.58, 0, Math.PI * 2);
      ctx.moveTo(s, s * 0.28);
      ctx.ellipse(0, s * 0.12, s, s * 0.3, -0.32, 0, Math.PI * 2);
      break;
    }
    case "arrow": {
      ctx.moveTo(-s, s * 0.7);
      ctx.quadraticCurveTo(s * 0.2, s * 0.75, s * 0.72, -s * 0.55);
      ctx.lineTo(s * 0.72, -s * 0.05);
      ctx.moveTo(s * 0.72, -s * 0.55);
      ctx.lineTo(s * 0.22, -s * 0.52);
      break;
    }
    case "crown": {
      ctx.moveTo(-s, s * 0.65);
      ctx.lineTo(-s * 0.85, -s * 0.45);
      ctx.lineTo(-s * 0.32, s * 0.08);
      ctx.lineTo(0, -s * 0.8);
      ctx.lineTo(s * 0.32, s * 0.08);
      ctx.lineTo(s * 0.85, -s * 0.45);
      ctx.lineTo(s, s * 0.65);
      ctx.closePath();
      break;
    }
    default:
      ctx.arc(0, 0, s, 0, Math.PI * 2);
  }
}

function shapePath(ctx: Ctx2D, shape: string, w: number, h: number) {
  const x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (shape) {
    case "circle":
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    case "rounded":
      ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.22);
      break;
    case "arch":
      ctx.moveTo(x, h / 2);
      ctx.lineTo(x, y + w / 2);
      ctx.arc(0, y + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(w / 2, h / 2);
      ctx.closePath();
      break;
    case "triangle":
      ctx.moveTo(0, y);
      ctx.lineTo(w / 2, h / 2);
      ctx.lineTo(x, h / 2);
      ctx.closePath();
      break;
    case "diamond":
      ctx.moveTo(0, y);
      ctx.lineTo(w / 2, 0);
      ctx.lineTo(0, h / 2);
      ctx.lineTo(x, 0);
      ctx.closePath();
      break;
    case "blob": {
      ctx.moveTo(-w * 0.42, -h * 0.18);
      ctx.bezierCurveTo(-w * 0.5, -h * 0.52, w * 0.05, -h * 0.55, w * 0.3, -h * 0.4);
      ctx.bezierCurveTo(w * 0.55, -h * 0.25, w * 0.48, h * 0.28, w * 0.22, h * 0.44);
      ctx.bezierCurveTo(-w * 0.05, h * 0.58, -w * 0.45, h * 0.4, -w * 0.42, -h * 0.18);
      break;
    }
    case "bar":
      ctx.roundRect(x, y, w, h, h / 2);
      break;
    case "ring-shape":
      ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.moveTo(w * 0.32, 0);
      ctx.ellipse(0, 0, w * 0.32, h * 0.32, 0, 0, Math.PI * 2, true);
      break;
    default:
      ctx.rect(x, y, w, h);
  }
}

export type ImageCache = Map<string, HTMLImageElement>;

function drawBackground(
  ctx: Ctx2D, W: number, H: number, bg: Background, images: ImageCache,
) {
  const img = bg.type === "image" && bg.src ? images.get(bg.src) : undefined;
  if (img && img.naturalWidth > 0) {
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight) * bg.zoom;
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (W - dw) / 2 + bg.panX * W;
    const dy = (H - dh) / 2 + bg.panY * W;
    ctx.save();
    const filters: string[] = [];
    if (bg.blur > 0.01) filters.push(`blur(${(bg.blur * W * 0.02).toFixed(1)}px)`);
    filters.push(`brightness(${bg.brightness}) contrast(${bg.contrast}) saturate(${bg.saturate})`);
    ctx.filter = filters.join(" ");
    // draw slightly oversized when blurred so edges don't fade
    const pad = bg.blur > 0.01 ? W * 0.03 : 0;
    ctx.drawImage(img, dx - pad, dy - pad, dw + pad * 2, dh + pad * 2);
    ctx.restore();
  } else if (bg.type === "solid") {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, W, H);
  } else {
    const a = ((bg.angle - 90) * Math.PI) / 180;
    const cx = W / 2, cy = H / 2;
    const len = Math.hypot(W, H) / 2;
    const g = ctx.createLinearGradient(
      cx - Math.cos(a) * len, cy - Math.sin(a) * len,
      cx + Math.cos(a) * len, cy + Math.sin(a) * len,
    );
    g.addColorStop(0, bg.color);
    g.addColorStop(1, bg.color2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  if (bg.glow > 0.01) {
    const g = ctx.createRadialGradient(W / 2, H * 0.72, 0, W / 2, H * 0.72, W * 0.75);
    g.addColorStop(0, `rgba(255,214,160,${0.22 * bg.glow})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (bg.darkenTop > 0.01) {
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.38);
    g.addColorStop(0, `rgba(0,0,0,${0.72 * bg.darkenTop})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.38);
  }
}

function drawLayer(
  ctx: Ctx2D, W: number, H: number, layer: Layer, images: ImageCache,
) {
  if (!layer.visible || layer.opacity <= 0.01) return;
  const cx = layer.x * W;
  const cy = layer.y * W;
  const w = layer.w * W;
  const h = layer.h * W;
  ctx.save();
  ctx.globalAlpha = layer.opacity;
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);

  switch (layer.kind) {
    case "text": {
      const font = FONTS.find((f) => f.id === layer.font) ?? FONTS[0]!;
      const lines = (layer.text ?? "").split("\n").slice(0, 4);
      const size = h / Math.max(1, lines.length) / 1.12;
      ctx.font = `${font.weight} ${size}px ${font.family}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if ((layer.shadow ?? 0) > 0.01) {
        ctx.shadowColor = `rgba(0,0,0,${0.65 * (layer.shadow ?? 0)})`;
        ctx.shadowBlur = size * 0.22 * (layer.shadow ?? 0);
        ctx.shadowOffsetY = size * 0.05;
      }
      const lineH = size * 1.12;
      lines.forEach((line, i) => {
        const ly = (i - (lines.length - 1) / 2) * lineH;
        if ((layer.outline ?? 0) > 0.01) {
          ctx.strokeStyle = "rgba(10,8,6,0.9)";
          ctx.lineWidth = size * 0.14 * (layer.outline ?? 0);
          ctx.lineJoin = "round";
          ctx.strokeText(line, 0, ly, w * 1.6);
        }
        ctx.fillStyle = layer.color ?? "#ffffff";
        ctx.fillText(line, 0, ly, w * 1.6);
      });
      break;
    }
    case "sticker": {
      const s = Math.min(w, h) / 2;
      glyphPath(ctx, layer.glyph ?? "star", s);
      ctx.fillStyle = layer.fill ?? "#e4572e";
      if (layer.glyph === "sun" || layer.glyph === "arrow") {
        ctx.strokeStyle = layer.fill ?? "#e4572e";
        ctx.lineWidth = s * 0.22;
        ctx.lineCap = "round";
        ctx.stroke();
        if (layer.glyph === "sun") ctx.fill();
      } else {
        ctx.fill("evenodd");
      }
      break;
    }
    case "shape": {
      shapePath(ctx, layer.glyph ?? "circle", w, h);
      ctx.fillStyle = layer.fill ?? "#1f7a6d";
      ctx.fill("evenodd");
      break;
    }
    case "gradient": {
      const a = (((layer.angle ?? 160) - 90) * Math.PI) / 180;
      const len = Math.hypot(w, h) / 2;
      const g = ctx.createLinearGradient(
        -Math.cos(a) * len, -Math.sin(a) * len,
        Math.cos(a) * len, Math.sin(a) * len,
      );
      g.addColorStop(0, rgba(layer.color ?? "#e4572e", 0));
      g.addColorStop(0.45, rgba(layer.color ?? "#e4572e", 0.75));
      g.addColorStop(1, rgba(layer.color2 ?? "#2b4acb", 0.95));
      shapePath(ctx, layer.glyph ?? "rounded", w, h);
      ctx.fillStyle = g;
      ctx.fill();
      break;
    }
    case "image": {
      const img = layer.src ? images.get(layer.src) : undefined;
      if (img && img.naturalWidth > 0) {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, (layer.radius ?? 0.06) * w);
        ctx.clip();
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.06);
        ctx.fill();
      }
      break;
    }
    case "paint": {
      const pts = layer.points ?? [];
      if (pts.length > 1) {
        ctx.strokeStyle = layer.color ?? "#e4572e";
        ctx.lineWidth = Math.max(1, (layer.thickness ?? 0.02) * W);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach(([px, py], i) => {
          const x = (px - 0.5) * w;
          const y = (py - 0.5) * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      break;
    }
    case "frame": {
      const inset = (layer.inset ?? 0.035) * W;
      ctx.strokeStyle = layer.color ?? "#ffffff";
      ctx.lineWidth = Math.max(1, (layer.lineWidth ?? 0.008) * W);
      ctx.beginPath();
      ctx.roundRect(
        -W / 2 + inset, -H / 2 + inset,
        W - inset * 2, H - inset * 2,
        (layer.radius ?? 0.05) * W,
      );
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function drawDoc(
  canvas: HTMLCanvasElement, doc: Doc, images: ImageCache,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, W, H, doc.bg, images);
  for (const layer of doc.layers) drawLayer(ctx, W, H, layer, images);

  if (doc.bg.vignette > 0.01) {
    const vg = ctx.createRadialGradient(
      W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78,
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(0,0,0,${0.62 * doc.bg.vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
  if (doc.bg.grain > 0.01) {
    const pattern = ctx.createPattern(getNoise(), "repeat");
    if (pattern) {
      ctx.save();
      ctx.globalAlpha = 0.16 * doc.bg.grain;
      ctx.globalCompositeOperation = "overlay";
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
}

/** Hit test in normalized coords (x fraction of width, y fraction of width). */
export function hitLayer(layer: Layer, nx: number, ny: number): boolean {
  if (!layer.visible) return false;
  const dx = nx - layer.x;
  const dy = ny - layer.y;
  const a = (-layer.rotation * Math.PI) / 180;
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= layer.w / 2 + 0.012 && Math.abs(ly) <= layer.h / 2 + 0.012;
}
