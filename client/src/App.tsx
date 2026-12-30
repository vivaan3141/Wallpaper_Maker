import {
  useCallback, useEffect, useRef, useState,
  type PointerEvent as RPointerEvent
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown, ArrowUp, BookOpen, Bookmark, Brush, Camera, Check, ChevronDown, ChevronUp,
  Circle, Clapperboard, Clock3, Copy, Crown, Diamond, Download, Eye, EyeOff, Flashlight,
  Flower2, Frame, Gamepad2, Heart, ImagePlus, Layers, LayoutTemplate, Loader2, Moon, Mountain,
  Move, Music, Orbit, Palette, Plus, Redo2, RotateCcw, RotateCw, Shuffle, Sparkles,
  Square, Star, Sun, Trash2, Triangle, Trophy, Type, Undo2, Upload, Wand2, Waves, X, Zap,
} from "lucide-react";
import {
  THEME_CATEGORIES, buildTheme, type ThemeCategory,
} from "./themes";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
  SIZES, FONTS, STICKERS, SHAPES, defaultBg, drawDoc, hitLayer, newId,
  type Background, type Doc, type Layer, type SizeKey,
} from "./editor";

import milkyWay from "./assets/examples/milky-way.jpg";
import oceanFog from "./assets/examples/ocean-fog.jpg";
import goldenCoast from "./assets/examples/golden-coast.jpg";
import neonCity from "./assets/examples/neon-city.jpg";
import aurora from "./assets/examples/aurora.jpg";
import desertDunes from "./assets/examples/desert-dunes.jpg";
import crabNebula from "./assets/examples/crab-nebula.jpg";
import karstPeaks from "./assets/examples/karst-peaks.jpg";

const FIELDS = actionFields<typeof Actions>();
type Wallpaper = ApiResponse<typeof api, "listWallpapers">["wallpapers"][number];
type Tab = "themes" | "examples" | "ai" | "add" | "layers" | "saved";

const CATEGORY_ICONS: Record<string, typeof Gamepad2> = {
  game: Gamepad2, movie: Clapperboard, book: BookOpen, "anime-tv": Zap,
  music: Music, sport: Trophy, "place-vibe": Mountain, other: Sparkles,
};

const SCENE_IDEAS = [
  "the iconic hero moment",
  "the world itself, wide and calm",
  "a dramatic close-up",
  "minimal, one strong subject",
  "at golden hour",
  "at night, glowing",
];

const EXAMPLES = [
  { id: "milky", name: "Milky Way", note: "over the lake, Perseids", src: milkyWay as string, credit: "Giles Laurent · CC BY-SA 4.0 · Wikimedia Commons" },
  { id: "fog", name: "Ocean of Fog", note: "sunrise, pink sky", src: oceanFog as string, credit: "Public domain · Wikimedia Commons" },
  { id: "coast", name: "Golden Coast", note: "cliffs at sunset", src: goldenCoast as string, credit: "CC BY 2.0 · Wikimedia Commons" },
  { id: "neon", name: "Neon City", note: "Shibuya after dark", src: neonCity as string, credit: "CC BY 2.0 · Wikimedia Commons" },
  { id: "aurora", name: "Aurora", note: "green fire over water", src: aurora as string, credit: "CC0 · Wikimedia Commons" },
  { id: "dunes", name: "Long Shadows", note: "Libyan desert dunes", src: desertDunes as string, credit: "Vyacheslav Argenberg · CC BY 4.0" },
  { id: "nebula", name: "Crab Nebula", note: "a star, exploded", src: crabNebula as string, credit: "NASA/ESA Hubble · Public domain" },
  { id: "karst", name: "Sea of Clouds", note: "karst peaks, Laos", src: karstPeaks as string, credit: "CC BY-SA 4.0 · Wikimedia Commons" },
];

const STYLES = [
  { id: "cinematic", label: "Cinematic", dot: "#2b4acb" },
  { id: "anime", label: "Anime", dot: "#e4572e" },
  { id: "minimal", label: "Minimal", dot: "#8a9a5b" },
  { id: "painterly", label: "Painterly", dot: "#e9a13b" },
  { id: "photo", label: "Photo", dot: "#5b7a99" },
  { id: "neon", label: "Neon dark", dot: "#7b2ff7" },
  { id: "blocky", label: "Blocky game", dot: "#3f9e4d" },
  { id: "retro", label: "Retro poster", dot: "#c0392b" },
] as const;
type StyleId = (typeof STYLES)[number]["id"];

const IDEAS = [
  "a robot king on a dark throne, glowing orange eyes",
  "a blocky hero leaping over a voxel valley at sunrise",
  "an astronaut waving at a huge ringed planet",
  "a lone swordsman under a giant moon, pine forest",
  "a chrome android in a rainy neon alley",
  "a dragon circling a floating island castle",
];
const GEN_PHASES = ["mixing the paints…", "sketching the scene…", "keeping the top clear for your clock…", "adding the glow…", "almost dry…"];
const SWATCHES = ["#ffffff", "#17130f", "#e4572e", "#e9a13b", "#f2c14e", "#1f7a6d", "#2b4acb", "#7b2ff7", "#ff5a8a", "#ffd9a0"];
const GRADIENT_PRESETS: [string, string, string][] = [
  ["Midnight", "#0b1026", "#2b4acb"],
  ["Ember", "#2b1b3d", "#ff8c42"],
  ["Forest", "#0e2a24", "#1f7a6d"],
  ["Rose", "#3d1026", "#ff5a8a"],
  ["Sand", "#f2c14e", "#e4572e"],
  ["Ink", "#17130f", "#4a4238"],
];

const STICKER_ICONS: Record<string, typeof Star> = {
  star: Star, heart: Heart, moon: Moon, sun: Sun, bolt: Zap, sparkle: Sparkles,
  ring: Circle, wave: Waves, flower: Flower2, planet: Orbit, arrow: RotateCw, crown: Crown,
};
const SHAPE_ICONS: Record<string, typeof Circle> = {
  circle: Circle, rounded: Square, arch: ChevronUp, triangle: Triangle,
  diamond: Diamond, blob: Circle, bar: Square, "ring-shape": Circle,
};

function Splatter({ color, className, style }: { color: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <path fill={color} d="M50 18c4-8 14-6 13 2 9-3 16 5 10 11 8 3 7 14-1 16 6 7 0 16-8 14 1 9-10 14-15 7-4 8-16 6-17-3-8 4-17-4-13-12-9-1-11-13-4-17C7 32 12 21 20 24c-2-9 8-15 14-9 3-7 14-6 16 3z" />
      <circle cx="88" cy="24" r="3.4" fill={color} /><circle cx="12" cy="78" r="2.6" fill={color} />
      <circle cx="80" cy="86" r="2" fill={color} /><circle cx="24" cy="10" r="2.2" fill={color} />
    </svg>
  );
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(t);
  }, []);
  return now;
}

interface DragState {
  type: "move" | "resize" | "rotate" | "bgpan" | "paint";
  id?: string;
  startX: number;
  startY: number;
  orig?: Layer;
  origBg?: Background;
  moved: boolean;
}

export function App() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("themes");
  const [themeCategorySel, setThemeCategorySel] = useState<ThemeCategory | null>(null);
  const [themeText, setThemeText] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const theme = themeCategorySel ? buildTheme(themeCategorySel, themeText) : null;
  const [sizeKey, setSizeKey] = useState<SizeKey>("phone");
  const [doc, setDoc] = useState<Doc>(() => ({
    bg: defaultBg(EXAMPLES[0]!.src, EXAMPLES[0]!.name),
    layers: [
      {
        id: newId(), kind: "text", name: "Text", x: 0.5, y: 1.42, w: 0.8, h: 0.13,
        rotation: -2, opacity: 1, visible: true, text: "stay hungry", font: "caveat",
        color: "#ffffff", outline: 0, shadow: 0.7,
      },
      {
        id: newId(), kind: "sticker", name: "Sparkle", x: 0.82, y: 1.18, w: 0.13, h: 0.13,
        rotation: 12, opacity: 1, visible: true, glyph: "sparkle", fill: "#f2c14e",
      },
    ],
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clockOn, setClockOn] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<StyleId>("cinematic");
  const [variations, setVariations] = useState<Wallpaper[]>([]);
  const [aiMeta, setAiMeta] = useState<{ prompt: string; style: string } | null>(null);
  const [genError, setGenError] = useState("");
  const [genElapsed, setGenElapsed] = useState(0);
  const [notice, setNotice] = useState("");
  const [promptError, setPromptError] = useState("");
  const [paintMode, setPaintMode] = useState(false);
  const [paintColor, setPaintColor] = useState("#e4572e");
  const [paintWidth, setPaintWidth] = useState(0.022);
  const [bgMoveMode, setBgMoveMode] = useState(false);
  const [snap, setSnap] = useState<{ v?: number; h?: number }>({});
  const [imgVersion, setImgVersion] = useState(0);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef(new Map<string, HTMLImageElement>());
  const dragRef = useRef<DragState | null>(null);
  const lastHistoryRef = useRef(0);
  const fileLayerRef = useRef<HTMLInputElement>(null);
  const fileBgRef = useRef<HTMLInputElement>(null);
  const now = useNow();

  const size = SIZES[sizeKey];
  const aspect = size.h / size.w;
  const previewW = sizeKey === "phone" ? 540 : sizeKey === "square" ? 640 : 760;
  const previewH = Math.round(previewW * aspect);
  const selected = doc.layers.find((l) => l.id === selectedId) ?? null;

  const ensureImage = useCallback((src: string) => {
    if (!src || imagesRef.current.has(src)) return;
    const img = new Image();
    img.onload = () => setImgVersion((v) => v + 1);
    img.src = src;
    imagesRef.current.set(src, img);
  }, []);

  useEffect(() => {
    ensureImage(doc.bg.src);
    for (const l of doc.layers) if (l.src) ensureImage(l.src);
  }, [doc, ensureImage]);

  useEffect(() => {
    const c = canvasRef.current;
    if (c) drawDoc(c, doc, imagesRef.current);
  }, [doc, previewW, previewH, imgVersion]);

  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => {
      if (live) setImgVersion((v) => v + 1);
    });
    return () => { live = false; };
  }, []);

  // ---- history ----
  const pushHistory = useCallback((current: Doc, force = false) => {
    const t = Date.now();
    if (!force && t - lastHistoryRef.current < 900) return;
    lastHistoryRef.current = t;
    setPast((p) => [...p.slice(-59), JSON.stringify(current)]);
    setFuture([]);
  }, []);

  const updateDoc = useCallback((fn: (d: Doc) => Doc, record = true, force = false) => {
    setDoc((d) => {
      if (record) pushHistory(d, force);
      return fn(d);
    });
  }, [pushHistory]);

  const undo = useCallback(() => {
    setPast((p) => {
      const prev = p[p.length - 1];
      if (!prev) return p;
      setFuture((f) => [JSON.stringify(doc), ...f].slice(0, 60));
      setDoc(JSON.parse(prev) as Doc);
      setSelectedId(null);
      return p.slice(0, -1);
    });
  }, [doc]);

  const redo = useCallback(() => {
    setFuture((f) => {
      const next = f[0];
      if (!next) return f;
      setPast((p) => [...p.slice(-59), JSON.stringify(doc)]);
      setDoc(JSON.parse(next) as Doc);
      setSelectedId(null);
      return f.slice(1);
    });
  }, [doc]);

  const updateLayer = useCallback((id: string, patch: Partial<Layer>, record = true) => {
    updateDoc((d) => ({
      ...d,
      layers: d.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }), record);
  }, [updateDoc]);

  const updateBg = useCallback((patch: Partial<Background>, record = true) => {
    updateDoc((d) => ({ ...d, bg: { ...d.bg, ...patch } }), record);
  }, [updateDoc]);

  const addLayer = useCallback((layer: Layer) => {
    updateDoc((d) => ({ ...d, layers: [...d.layers, layer] }), true, true);
    setSelectedId(layer.id);
    setPaintMode(false);
    setBgMoveMode(false);
  }, [updateDoc]);

  const deleteLayer = useCallback((id: string) => {
    updateDoc((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== id) }), true, true);
    setSelectedId((s) => (s === id ? null : s));
  }, [updateDoc]);

  const duplicateLayer = useCallback((id: string) => {
    const src = doc.layers.find((l) => l.id === id);
    if (!src) return;
    const copy: Layer = {
      ...src, id: newId(), name: `${src.name} copy`,
      x: Math.min(0.92, src.x + 0.05), y: src.y + 0.05,
      points: src.points ? src.points.map((p) => [...p] as [number, number]) : undefined,
    };
    addLayer(copy);
  }, [doc, addLayer]);

  const reorder = useCallback((id: string, dir: 1 | -1) => {
    updateDoc((d) => {
      const i = d.layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.layers.length) return d;
      const layers = [...d.layers];
      const [item] = layers.splice(i, 1);
      if (item) layers.splice(j, 0, item);
      return { ...d, layers };
    }, true, true);
  }, [updateDoc]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault(); redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault(); deleteLayer(selectedId);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault(); duplicateLayer(selectedId);
      } else if (selectedId && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 0.02 : 0.005;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const l = doc.layers.find((x) => x.id === selectedId);
        if (l) updateLayer(selectedId, { x: l.x + dx, y: l.y + dy });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selectedId, deleteLayer, duplicateLayer, doc, updateLayer]);

  // ---- data ----
  const saved = useQuery({
    queryKey: ["wallpapers"],
    queryFn: () => api.listWallpapers({ limit: 60 }),
  });

  // ---- themes: pick a category, type the specific theme ----
  const pickCategory = useCallback((cat: ThemeCategory) => {
    if (themeCategorySel?.id !== cat.id) setThemeText("");
    setThemeCategorySel(cat);
    setStyle(cat.style);
    setPromptError("");
    setFallbackNotice("");
  }, [themeCategorySel]);

  const clearTheme = useCallback(() => {
    setThemeCategorySel(null);
    setThemeText("");
    setFallbackNotice("");
  }, []);

  const generate = useMutation({
    mutationFn: async () => api.generateWallpaper({
      prompt: prompt.trim(), style, orientation: size.orientation,
      sizeLabel: size.label, count: 3,
      themeName: theme?.name ?? "",
      themeCategory: theme?.category.label ?? "",
      themeGuidance: theme?.guidance ?? "",
    }),
    onMutate: () => { setGenError(""); setGenElapsed(0); setFallbackNotice(""); },
    onSuccess: (data) => {
      setVariations(data.wallpapers);
      const first = data.wallpapers[0];
      if (first?.imageUrl) {
        ensureImage(first.imageUrl);
        updateBg({ type: "image", src: first.imageUrl, name: first.prompt, panX: 0, panY: 0, zoom: 1 }, true);
        setAiMeta({ prompt: first.prompt, style: first.style });
      }
      if (data.fallbackUsed) {
        const msg = `The image model wouldn't paint ${data.themeName} directly, so this is an original scene inspired by that world — same mood, colors and scenery, no exact characters.`;
        setFallbackNotice(msg);
        setNotice(msg);
      } else {
        setNotice(
          data.themeName
            ? `${data.themeName} wallpaper painted — it's on the canvas. Move things around.`
            : "Fresh off the easel — it's on the canvas. Move things around.",
        );
      }
      queryClient.invalidateQueries({ queryKey: ["wallpapers"] });
    },
    onError: (e) => setGenError(e instanceof Error ? e.message : "Generation failed. Try again."),
  });

  useEffect(() => {
    if (!generate.isPending) return;
    const t = setInterval(() => setGenElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [generate.isPending]);

  const save = useMutation({
    mutationFn: async (payload: {
      title: string; kind: "ai" | "template"; prompt: string; style: string;
      sizeLabel: string; configJson: string; imageBase64: string; imageMime: "image/jpeg";
    }) => api.saveWallpaper(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wallpapers"] }),
    onError: () => setNotice("Downloaded, but saving to your collection failed."),
  });

  const remove = useMutation({
    mutationFn: async (id: number) => api.deleteWallpaper({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wallpapers"] }),
    onError: () => setNotice("Couldn't delete that one."),
  });

  const renderExport = useCallback((): HTMLCanvasElement => {
    const c = document.createElement("canvas");
    c.width = size.w;
    c.height = size.h;
    drawDoc(c, doc, imagesRef.current);
    return c;
  }, [size, doc]);

  const currentTitle = doc.bg.name || aiMeta?.prompt || "Wallpaper";

  const persistCopy = useCallback((exportCanvas: HTMLCanvasElement) => {
    const thumb = document.createElement("canvas");
    const tw = 540;
    thumb.width = tw;
    thumb.height = Math.round((exportCanvas.height / exportCanvas.width) * tw);
    const tctx = thumb.getContext("2d");
    if (!tctx) return;
    tctx.drawImage(exportCanvas, 0, 0, thumb.width, thumb.height);
    const dataUrl = thumb.toDataURL("image/jpeg", 0.85);
    save.mutate({
      title: currentTitle.slice(0, 80),
      kind: aiMeta ? "ai" : "template",
      prompt: aiMeta?.prompt ?? "",
      style: aiMeta?.style ?? "",
      sizeLabel: size.label,
      configJson: JSON.stringify({ doc, sizeKey }),
      imageBase64: dataUrl.split(",")[1] ?? "",
      imageMime: "image/jpeg",
    });
  }, [save, currentTitle, aiMeta, size, doc, sizeKey]);

  const download = useCallback(() => {
    const c = renderExport();
    c.toBlob((blob) => {
      if (!blob) { setNotice("Export failed — try again."); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wallpaper-${size.w}x${size.h}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice(`Downloaded at ${size.w}×${size.h} — exactly what's on the canvas.`);
      persistCopy(c);
    }, "image/png");
  }, [renderExport, size, persistCopy]);

  const saveOnly = useCallback(() => {
    persistCopy(renderExport());
    setNotice("Saved to My walls — layers and all, reopen it anytime.");
  }, [persistCopy, renderExport]);

  const startGenerate = () => {
    if (!theme && prompt.trim().length < 2) {
      setPromptError("Pick a theme category, or describe the wallpaper — a character, a scene, a mood.");
      return;
    }
    setPromptError("");
    generate.mutate();
  };

  const loadSaved = (wp: Wallpaper) => {
    try {
      const cfg = JSON.parse(wp.configJson) as { doc?: Doc; sizeKey?: SizeKey };
      if (cfg.doc && cfg.doc.bg && Array.isArray(cfg.doc.layers)) {
        if (cfg.sizeKey && SIZES[cfg.sizeKey]) setSizeKey(cfg.sizeKey);
        pushHistory(doc, true);
        setDoc(cfg.doc);
        setSelectedId(null);
        setNotice(`Reopened “${wp.title}” — every layer is editable again.`);
        return;
      }
    } catch { /* fall through */ }
    if (wp.imageUrl) {
      ensureImage(wp.imageUrl);
      updateBg({ type: "image", src: wp.imageUrl, name: wp.title, panX: 0, panY: 0, zoom: 1 });
      if (wp.prompt) setAiMeta({ prompt: wp.prompt, style: wp.style });
    }
  };

  const pickExample = (ex: (typeof EXAMPLES)[number]) => {
    ensureImage(ex.src);
    updateBg({ type: "image", src: ex.src, name: ex.name, panX: 0, panY: 0, zoom: 1 }, true);
    setAiMeta(null);
    setSelectedId(null);
    setNotice(`${ex.name} is on the canvas — drag, paint, layer it up.`);
  };

  const changeSize = (k: SizeKey) => {
    setSizeKey(k);
    const a = SIZES[k].h / SIZES[k].w;
    updateDoc((d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.kind === "frame" ? { ...l, x: 0.5, y: a / 2, w: 1, h: a } : l),
    }), false);
  };

  // ---- upload ----
  const readUpload = (file: File, asBackground: boolean) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1440;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/jpeg", 0.88);
      URL.revokeObjectURL(url);
      ensureImage(dataUrl);
      if (asBackground) {
        updateBg({ type: "image", src: dataUrl, name: file.name.replace(/\.[^.]+$/, ""), panX: 0, panY: 0, zoom: 1 }, true);
        setAiMeta(null);
        setNotice("Your photo is the background now. Pan and zoom it in the inspector.");
      } else {
        const ar = img.naturalHeight / img.naturalWidth;
        addLayer({
          id: newId(), kind: "image", name: file.name.replace(/\.[^.]+$/, "") || "Photo",
          x: 0.5, y: aspect * 0.55, w: 0.62, h: 0.62 * ar,
          rotation: -2, opacity: 1, visible: true, src: dataUrl, radius: 0.06,
        });
        setNotice("Photo layer added — drag it, resize from the corners.");
      }
    };
    img.onerror = () => setNotice("Couldn't read that image. Try a JPG or PNG.");
    img.src = url;
  };

  // ---- canvas interaction ----
  const toNorm = (e: RPointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { nx: 0, ny: 0 };
    return {
      nx: (e.clientX - rect.left) / rect.width,
      ny: (e.clientY - rect.top) / rect.width,
    };
  };

  const snapPoint = (x: number, y: number) => {
    const threshold = 0.018;
    let sx = x, sy = y;
    const next: { v?: number; h?: number } = {};
    for (const v of [0.5, 0.08, 0.92]) {
      if (Math.abs(x - v) < threshold) { sx = v; next.v = v; break; }
    }
    const clockY = aspect * 0.32;
    for (const hLine of [aspect / 2, clockY, aspect * 0.82]) {
      if (Math.abs(y - hLine) < threshold) { sy = hLine; next.h = hLine; break; }
    }
    setSnap(next);
    return { x: sx, y: sy };
  };

  const onStageDown = (e: RPointerEvent) => {
    const { nx, ny } = toNorm(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (paintMode) {
      const id = newId();
      const layer: Layer = {
        id, kind: "paint", name: "Brush stroke",
        x: 0.5, y: aspect / 2, w: 1, h: aspect,
        rotation: 0, opacity: 1, visible: true,
        color: paintColor, thickness: paintWidth,
        points: [[nx, ny / aspect]],
      };
      pushHistory(doc, true);
      setDoc((d) => ({ ...d, layers: [...d.layers, layer] }));
      setSelectedId(id);
      dragRef.current = { type: "paint", id, startX: nx, startY: ny, moved: true };
      return;
    }
    if (bgMoveMode) {
      dragRef.current = { type: "bgpan", startX: nx, startY: ny, origBg: doc.bg, moved: false };
      return;
    }
    // topmost layer first
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const layer = doc.layers[i]!;
      if (hitLayer(layer, nx, ny)) {
        setSelectedId(layer.id);
        dragRef.current = {
          type: "move", id: layer.id, startX: nx, startY: ny,
          orig: { ...layer }, moved: false,
        };
        return;
      }
    }
    setSelectedId(null);
    dragRef.current = { type: "bgpan", startX: nx, startY: ny, origBg: doc.bg, moved: false };
  };

  const onStageMove = (e: RPointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { nx, ny } = toNorm(e);
    const dx = nx - drag.startX;
    const dy = ny - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 0.002) drag.moved = true;

    if (drag.type === "paint" && drag.id) {
      setDoc((d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.id === drag.id
            ? { ...l, points: [...(l.points ?? []), [nx, ny / aspect] as [number, number]] }
            : l),
      }));
      return;
    }
    if (drag.type === "bgpan" && drag.origBg) {
      if (!drag.moved) return;
      const ob = drag.origBg;
      setDoc((d) => ({
        ...d,
        bg: {
          ...d.bg,
          panX: Math.max(-0.6, Math.min(0.6, ob.panX + dx)),
          panY: Math.max(-0.9, Math.min(0.9, ob.panY + dy)),
        },
      }));
      return;
    }
    if (!drag.orig || !drag.id) return;
    const orig = drag.orig;
    if (drag.type === "move") {
      const snapped = snapPoint(orig.x + dx, orig.y + dy);
      setDoc((d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.id === drag.id ? { ...l, x: snapped.x, y: snapped.y } : l),
      }));
    } else if (drag.type === "resize") {
      const origDist = Math.hypot(drag.startX - orig.x, drag.startY - orig.y) || 0.01;
      const newDist = Math.hypot(nx - orig.x, ny - orig.y);
      const scale = Math.max(0.12, Math.min(4, newDist / origDist));
      setDoc((d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.id === drag.id
            ? { ...l, w: Math.max(0.03, orig.w * scale), h: Math.max(0.02, orig.h * scale) }
            : l),
      }));
    } else if (drag.type === "rotate") {
      const angle = (Math.atan2(ny - orig.y, nx - orig.x) * 180) / Math.PI + 90;
      const snapped = Math.round(angle / 5) * 5;
      const final = Math.abs(angle - snapped) < 3 ? snapped : Math.round(angle);
      setDoc((d) => ({
        ...d,
        layers: d.layers.map((l) => (l.id === drag.id ? { ...l, rotation: final } : l)),
      }));
    }
  };

  const onStageUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    setSnap({});
    if (!drag) return;
    if (drag.type === "paint" && drag.id) {
      // tighten the stroke's box to its actual bounds so it moves/resizes naturally
      setDoc((d) => ({
        ...d,
        layers: d.layers.map((l) => {
          if (l.id !== drag.id || !l.points || l.points.length < 2) return l;
          const xs = l.points.map((p) => p[0]);
          const ys = l.points.map((p) => p[1] * aspect);
          const minX = Math.min(...xs), maxX = Math.max(...xs);
          const minY = Math.min(...ys), maxY = Math.max(...ys);
          const w = Math.max(0.04, maxX - minX);
          const h = Math.max(0.04, maxY - minY);
          return {
            ...l,
            x: (minX + maxX) / 2, y: (minY + maxY) / 2, w, h,
            points: l.points.map(([px, py]) => [
              (px - minX) / w, (py * aspect - minY) / h,
            ] as [number, number]),
          };
        }),
      }));
      setNotice("Stroke painted. Drag it, duplicate it, stack more on top.");
      return;
    }
    if (drag.moved && drag.type !== "bgpan") {
      // history entry = state before this drag
      if (drag.orig) {
        const before: Doc = {
          ...doc,
          layers: doc.layers.map((l) => (l.id === drag.id ? drag.orig! : l)),
        };
        pushHistory(before, true);
      }
    } else if (drag.moved && drag.type === "bgpan" && drag.origBg) {
      pushHistory({ ...doc, bg: drag.origBg }, true);
    }
  };

  const startHandle = (e: RPointerEvent, type: "resize" | "rotate") => {
    if (!selected) return;
    e.stopPropagation();
    const { nx, ny } = toNorm(e);
    (stageRef.current as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      type, id: selected.id, startX: nx, startY: ny,
      orig: { ...selected }, moved: false,
    };
  };

  // ---- add-layer factories ----
  const centerY = aspect * 0.58;
  const addText = () => addLayer({
    id: newId(), kind: "text", name: "Text", x: 0.5, y: centerY, w: 0.8, h: 0.14,
    rotation: 0, opacity: 1, visible: true, text: "your words", font: "archivo",
    color: "#ffffff", outline: 0, shadow: 0.7,
  });
  const addSticker = (glyph: string) => addLayer({
    id: newId(), kind: "sticker", name: glyph[0]!.toUpperCase() + glyph.slice(1),
    x: 0.5, y: centerY, w: 0.24, h: 0.24, rotation: 0, opacity: 1, visible: true,
    glyph, fill: "#f2c14e",
  });
  const addShape = (glyph: string) => addLayer({
    id: newId(), kind: "shape", name: glyph[0]!.toUpperCase() + glyph.slice(1),
    x: 0.5, y: centerY, w: glyph === "bar" ? 0.6 : 0.34, h: glyph === "bar" ? 0.07 : 0.34,
    rotation: 0, opacity: 0.9, visible: true, glyph, fill: "#e4572e",
  });
  const addGradient = () => addLayer({
    id: newId(), kind: "gradient", name: "Gradient wash",
    x: 0.5, y: aspect * 0.78, w: 1.05, h: aspect * 0.55,
    rotation: 0, opacity: 0.85, visible: true, glyph: "rounded",
    color: "#e4572e", color2: "#2b1b3d", angle: 180,
  });
  const addFrame = () => addLayer({
    id: newId(), kind: "frame", name: "Frame",
    x: 0.5, y: aspect / 2, w: 1, h: aspect,
    rotation: 0, opacity: 1, visible: true,
    color: "#ffffff", inset: 0.035, lineWidth: 0.008, radius: 0.05,
  });

  const shuffleBg = () => {
    const ex = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]!;
    pickExample(ex);
  };

  const clockTime = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M/i, "");
  const clockDate = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  const genPhase = GEN_PHASES[Math.min(GEN_PHASES.length - 1, Math.floor(genElapsed / 6))] ?? GEN_PHASES[0];

  const tabs: { id: Tab; label: string; short: string; Icon: typeof Sparkles }[] = [
    { id: "themes", label: "Themes", short: "Themes", Icon: Gamepad2 },
    { id: "examples", label: "Examples", short: "Photos", Icon: LayoutTemplate },
    { id: "ai", label: "AI paint", short: "AI", Icon: Sparkles },
    { id: "add", label: "Add", short: "Add", Icon: Plus },
    { id: "layers", label: "Layers", short: "Layers", Icon: Layers },
    { id: "saved", label: "My walls", short: "Walls", Icon: Heart },
  ];

  const sliderRow = (
    label: string, value: number, min: number, max: number, step: number,
    onChange: (v: number) => void, format?: (v: number) => string,
  ) => (
    <div className="flex items-center gap-3" key={label}>
      <label htmlFor={`sl-${label}`} className="w-28 shrink-0 text-[13px] font-bold">{label}</label>
      <input
        id={`sl-${label}`} type="range" min={min} max={max} step={step}
        aria-label={label} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range min-w-0 flex-1"
      />
      <span className="w-11 shrink-0 text-right text-[12px] font-bold tabular-nums text-[var(--dim)]">
        {format ? format(value) : value.toFixed(2)}
      </span>
    </div>
  );

  const colorRow = (label: string, value: string, onChange: (c: string) => void) => (
    <div className="flex items-center gap-2" key={label}>
      <span className="w-28 shrink-0 text-[13px] font-bold">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {SWATCHES.map((c) => (
          <button
            key={c} type="button" aria-label={`${label} ${c}`}
            onClick={() => onChange(c)}
            className={`h-7 w-7 rounded-full border-2 shadow-inner transition-transform hover:scale-110 ${
              value.toLowerCase() === c ? "border-[var(--accent)] scale-110" : "border-black/15"
            }`}
            style={{ background: `radial-gradient(circle at 32% 28%, #ffffff88, transparent 45%), ${c}` }}
          />
        ))}
        <label className="relative block cursor-pointer" aria-label={`${label} custom color`}>
          <input
            type="color" value={value} aria-label={`${label} custom color, currently ${value}`}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-dashed border-[var(--dim)] text-[var(--dim)]">
            <Palette size={14} />
          </span>
        </label>
        <span className="text-[11px] font-bold uppercase text-[var(--dim)]">{value}</span>
      </div>
    </div>
  );

  const variationsBlock = variations.length > 0 && (
    <div className="pop-in mt-4">
      <p className="mb-2 text-[15px] font-extrabold">Variations</p>
      <div className="flex gap-3">
        {variations.map((v, i) => (
          <button key={v.id} type="button" aria-label={`Use variation ${i + 1}`}
            onClick={() => {
              if (!v.imageUrl) return;
              ensureImage(v.imageUrl);
              updateBg({ type: "image", src: v.imageUrl, name: v.prompt, panX: 0, panY: 0, zoom: 1 });
              setAiMeta({ prompt: v.prompt, style: v.style });
            }}
            className="wall-card relative w-24 shrink-0 overflow-hidden rounded-2xl shadow-lg">
            {v.imageUrl && <img src={v.imageUrl} alt="" className="aspect-[9/16] w-full object-cover" />}
            <span className="font-hand absolute bottom-1 left-2 text-[19px] font-bold text-white" style={{ textShadow: "0 1px 6px rgba(0,0,0,.8)" }}>no. {i + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
      <input ref={fileLayerRef} type="file" accept="image/*" className="hidden" aria-label="Upload image layer"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) readUpload(f, false); e.target.value = ""; }} />
      <input ref={fileBgRef} type="file" accept="image/*" className="hidden" aria-label="Upload background photo"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) readUpload(f, true); e.target.value = ""; }} />

      {/* header */}
      <header className="rise-in mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-2 pt-5 sm:px-6">
        <div className="mr-auto">
          <h1 className="font-serif-d text-[30px] font-extrabold leading-none tracking-tight sm:text-[36px]">
            Wallpaper <span className="italic text-[var(--accent)]">Studio</span>
          </h1>
          <svg viewBox="0 0 260 12" className="mt-1 h-2.5 w-44" aria-hidden="true" preserveAspectRatio="none">
            <path d="M3 8 C 70 2, 170 11, 257 4" fill="none" stroke="#e4572e" strokeWidth="5" strokeLinecap="round" className="stroke-draw" opacity="0.85" />
          </svg>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={undo} disabled={past.length === 0} aria-label="Undo"
            className="tab-btn grid h-10 w-10 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-35">
            <Undo2 size={18} />
          </button>
          <button type="button" onClick={redo} disabled={future.length === 0} aria-label="Redo"
            className="tab-btn grid h-10 w-10 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] disabled:opacity-35">
            <Redo2 size={18} />
          </button>
          <button type="button" onClick={() => setClockOn((v) => !v)} aria-pressed={clockOn} aria-label="Toggle clock preview"
            className={`tab-btn grid h-10 w-10 place-items-center rounded-full border ${clockOn ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
            <Clock3 size={18} />
          </button>
        </div>
        <div className="flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1" role="group" aria-label="Wallpaper size">
          {(Object.keys(SIZES) as SizeKey[]).map((k) => (
            <button key={k} type="button" onClick={() => changeSize(k)} aria-pressed={sizeKey === k}
              className={`tab-btn rounded-full px-3 py-1.5 text-[13px] font-extrabold ${sizeKey === k ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--dim)]"}`}>
              {k === "phone" ? "Phone" : k === "desktop" ? "Desktop" : "Square"}
            </button>
          ))}
        </div>
        <button type="button" onClick={download}
          className="paint-btn flex items-center gap-2 rounded-full bg-[var(--teal)] px-5 py-2.5 text-[15px] font-black text-white">
          <Download size={18} /> {size.w}×{size.h}
        </button>
      </header>

      <div className="mx-auto flex max-w-[1600px] flex-col lg:grid lg:h-[calc(100vh-96px)] lg:grid-cols-[330px_minmax(0,1fr)_320px]">
        {/* left panel */}
        <aside className="order-2 w-full min-w-0 px-4 pb-36 pt-2 sm:px-6 lg:order-1 lg:overflow-y-auto lg:pb-10 lg:pr-2" aria-label="Studio panel">
          <nav className="mb-5 hidden gap-1 lg:flex" aria-label="Studio tools">
            {tabs.map(({ id, label, short, Icon }) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} aria-label={label}
                className={`tab-btn flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-0.5 py-2.5 text-[11px] font-extrabold ${
                  tab === id ? "bg-[var(--ink)] text-[var(--bg)] shadow-lg" : "text-[var(--dim)] hover:bg-[var(--surface2)]"
                }`}>
                <Icon size={20} strokeWidth={2.3} />{short}
              </button>
            ))}
          </nav>

          <div key={tab} className="panel-in min-w-0">
            {tab === "themes" && (
              <section aria-label="Theme picker">
                <h2 className="font-serif-d text-[30px] font-extrabold leading-tight">
                  Pick a <span className="italic text-[var(--accent)]">world.</span>
                </h2>
                <p className="font-hand mt-1 text-[21px] leading-tight text-[var(--dim)]">
                  tap a category, type the theme — there are infinite
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3" role="group" aria-label="Theme categories">
                  {THEME_CATEGORIES.map((cat, i) => {
                    const Icon = CATEGORY_ICONS[cat.id] ?? Sparkles;
                    const active = themeCategorySel?.id === cat.id;
                    return (
                      <button key={cat.id} type="button" onClick={() => pickCategory(cat)}
                        aria-label={`Theme category ${cat.label}`}
                        aria-pressed={active}
                        className={`wall-card card-in relative min-h-[96px] overflow-hidden rounded-[20px] p-3.5 text-left text-white shadow-[0_12px_24px_rgba(32,26,20,.28)] ${
                          active ? "ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]" : ""
                        }`}
                        style={{
                          background: `linear-gradient(145deg, ${cat.colors[0]}, ${cat.colors[1]})`,
                          animationDelay: `${i * 45}ms`,
                        }}>
                        <span aria-hidden="true" className="font-serif-d pointer-events-none absolute -right-1 -top-4 text-[68px] font-extrabold italic leading-none text-white/20">
                          {cat.label.charAt(0)}
                        </span>
                        <Icon size={24} strokeWidth={2.2} aria-hidden="true" className="relative drop-shadow" />
                        <span className="relative mt-4 block text-[17px] font-black leading-tight" style={{ textShadow: "0 1px 8px rgba(0,0,0,.45)" }}>
                          {cat.label}
                        </span>
                        {active && (
                          <span className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-white text-[var(--accent)] shadow">
                            <Check size={15} strokeWidth={3.2} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {theme ? (
                  <div key={theme.category.id} className="pop-in relative mt-4 overflow-hidden rounded-[22px] p-4 text-white shadow-[0_18px_36px_rgba(32,26,20,.35)]"
                    style={{ background: `linear-gradient(145deg, ${theme.category.colors[0]}, ${theme.category.colors[1]})` }}>
                    <span aria-hidden="true" className="font-serif-d pointer-events-none absolute -right-2 -top-6 text-[110px] font-extrabold italic leading-none text-white/20">
                      {(theme.name || theme.category.label).charAt(0)}
                    </span>
                    <div className="relative flex items-start gap-2">
                      <label htmlFor="theme-name" className="min-w-0 flex-1 text-[20px] font-black leading-tight" style={{ textShadow: "0 1px 8px rgba(0,0,0,.4)" }}>
                        {theme.category.question}
                      </label>
                      <button type="button" onClick={clearTheme} aria-label={`Remove ${theme.displayName} theme`}
                        className="tab-btn grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/35 text-white backdrop-blur">
                        <X size={17} strokeWidth={2.6} />
                      </button>
                    </div>
                    <input id="theme-name" value={themeText} autoFocus
                      onChange={(e) => { setThemeText(e.target.value); setFallbackNotice(""); }}
                      maxLength={80} aria-label={theme.category.question}
                      placeholder={theme.category.placeholder}
                      className="relative mt-2 w-full rounded-2xl border-2 border-white/50 bg-black/30 px-4 py-3 text-[18px] font-bold text-white outline-none backdrop-blur placeholder:font-semibold placeholder:text-white/60 focus:border-white" />
                    <label htmlFor="theme-idea" className="relative mt-3.5 block text-[13px] font-black">
                      Your scene <span className="font-semibold text-white/80">(optional — theme alone works)</span>
                    </label>
                    <input id="theme-idea" value={prompt} onChange={(e) => setPrompt(e.target.value)}
                      {...FIELDS.generateWallpaper.prompt}
                      placeholder={theme.category.id === "game" ? "e.g. elytra mace launch at sunset" : "e.g. the hero, dramatic light"}
                      className="relative mt-1.5 w-full rounded-2xl border-2 border-white/40 bg-black/30 px-3.5 py-2.5 text-[15px] font-semibold text-white outline-none backdrop-blur placeholder:text-white/60 focus:border-white" />
                    <div className="relative mt-2 flex flex-wrap gap-1.5">
                      {SCENE_IDEAS.map((idea) => (
                        <button key={idea} type="button" onClick={() => setPrompt(idea)}
                          aria-pressed={prompt === idea}
                          className={`ink-btn rounded-full px-2.5 py-1 text-[12px] font-bold backdrop-blur ${
                            prompt === idea ? "bg-white text-black" : "bg-black/30 text-white"
                          }`}>
                          {idea}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={startGenerate} disabled={generate.isPending}
                      className="paint-btn relative mt-3.5 flex w-full items-center justify-center gap-2 rounded-[18px] bg-white px-5 py-3.5 text-[17px] font-black text-black">
                      {generate.isPending ? <Loader2 className="animate-spin" size={21} /> : <Wand2 size={21} />}
                      {generate.isPending
                        ? `Painting ${theme.displayName}… ${genElapsed}s`
                        : theme.name
                          ? `Generate ${theme.name} wallpaper`
                          : `Generate a ${theme.category.label.toLowerCase()} wallpaper`}
                    </button>
                    {!theme.name && (
                      <p className="font-hand relative mt-2 text-center text-[19px] font-semibold text-white/90">
                        type the specific {theme.category.label.toLowerCase()} above — or generate a generic one
                      </p>
                    )}
                    <button type="button" onClick={() => setTab("ai")}
                      className="font-hand relative mt-1.5 w-full text-center text-[19px] font-semibold text-white/90">
                      change style &amp; more in AI paint →
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 rounded-[20px] border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-4 text-center text-[14px] font-semibold text-[var(--dim)]">
                    Tap a category — then type any game, movie, book, anything. It drives the whole wallpaper.
                  </p>
                )}

                {fallbackNotice && (
                  <p role="status" className="pop-in mt-3 rounded-2xl border-2 border-[var(--ochre)] bg-[var(--surface)] p-3.5 text-[14px] font-semibold">
                    {fallbackNotice}
                  </p>
                )}
                {genError && (
                  <div role="alert" className="pop-in mt-3 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface)] p-3.5">
                    <p className="text-[14px] font-semibold">{genError}</p>
                    <button type="button" onClick={startGenerate}
                      className="ink-btn mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-2 text-[14px] font-bold text-[var(--bg)]">
                      <RotateCcw size={15} /> Try again
                    </button>
                  </div>
                )}
                {variationsBlock}
              </section>
            )}

            {tab === "examples" && (
              <section aria-label="Real wallpaper examples">
                <h2 className="font-serif-d text-[28px] font-extrabold leading-tight">
                  Start with a <span className="italic text-[var(--teal)]">real</span> photograph.
                </h2>
                <p className="font-hand mt-1 text-[21px] leading-tight text-[var(--dim)]">tap one — then move, paint &amp; layer anything on top</p>
                <div className="mt-4 grid grid-cols-2 gap-3.5">
                  {EXAMPLES.map((ex, i) => (
                    <button key={ex.id} type="button" onClick={() => pickExample(ex)}
                      aria-label={`Use example wallpaper ${ex.name}`}
                      aria-pressed={doc.bg.src === ex.src}
                      className="wall-card card-in group relative block overflow-hidden rounded-[20px] text-left shadow-[0_14px_30px_rgba(32,26,20,.25)]"
                      style={{ animationDelay: `${i * 70}ms`, transform: `rotate(${i % 2 ? 0.7 : -0.7}deg)` }}
                      onPointerMove={(e) => {
                        if (e.pointerType !== "mouse") return;
                        const r = e.currentTarget.getBoundingClientRect();
                        const rx = ((e.clientY - r.top) / r.height - 0.5) * -9;
                        const ry = ((e.clientX - r.left) / r.width - 0.5) * 11;
                        e.currentTarget.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
                      }}
                      onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}>
                      <img src={ex.src} alt={`${ex.name} — ${ex.note}`} className="aspect-[9/14] w-full object-cover" loading={i < 4 ? "eager" : "lazy"} />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pb-2.5 pt-10 text-white">
                        <span className="font-serif-d block text-[17px] font-bold italic leading-tight">{ex.name}</span>
                        <span className="block text-[11px] font-semibold text-white/80">{ex.note}</span>
                      </span>
                      {doc.bg.src === ex.src && (
                        <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[var(--accent)] text-white shadow">
                          <Check size={16} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={shuffleBg}
                  className="ink-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full border-2 border-[var(--ink)]/50 bg-[var(--surface)] py-3 text-[15px] font-extrabold">
                  <Shuffle size={17} /> Surprise me
                </button>
                <p className="mt-3 text-[11px] font-medium leading-relaxed text-[var(--dim)]">
                  Photos via Wikimedia Commons — {EXAMPLES.map((e) => e.credit).filter((v, i, a) => a.indexOf(v) === i).join(" · ")}
                </p>
              </section>
            )}

            {tab === "ai" && (
              <section aria-label="AI wallpaper generator">
                <h2 className="font-serif-d text-[28px] font-extrabold leading-tight">
                  Describe it. <span className="italic text-[var(--accent)]">AI paints it.</span>
                </h2>
                {theme ? (
                  <div className="pop-in mt-4 flex items-center gap-3 rounded-[20px] p-3.5 text-white shadow-lg"
                    style={{ background: `linear-gradient(145deg, ${theme.category.colors[0]}, ${theme.category.colors[1]})` }}>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-black uppercase tracking-widest text-white/85">{theme.category.label} theme</p>
                      <p className="font-serif-d truncate text-[22px] font-extrabold leading-tight">{theme.displayName}</p>
                    </div>
                    <button type="button" onClick={() => setTab("themes")}
                      className="ink-btn shrink-0 rounded-full bg-white px-3.5 py-2 text-[13px] font-black text-black">
                      Change
                    </button>
                    <button type="button" onClick={clearTheme} aria-label={`Remove ${theme.displayName} theme`}
                      className="tab-btn grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/35 text-white">
                      <X size={16} strokeWidth={2.6} />
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setTab("themes")}
                    className="ink-btn mt-4 flex w-full items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-[var(--accent)] bg-[var(--surface)] px-4 py-3.5 text-[15px] font-black text-[var(--accent)]">
                    <Gamepad2 size={19} /> Pick a theme — game, movie, book…
                  </button>
                )}
                {fallbackNotice && (
                  <p role="status" className="pop-in mt-3 rounded-2xl border-2 border-[var(--ochre)] bg-[var(--surface)] p-3.5 text-[14px] font-semibold">
                    {fallbackNotice}
                  </p>
                )}
                <label htmlFor="prompt" className="mt-4 block text-[14px] font-bold">
                  Your idea{theme ? <span className="font-semibold text-[var(--dim)]"> (optional — {theme.displayName} alone works)</span> : ""}
                </label>
                <textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)}
                  {...FIELDS.generateWallpaper.prompt} rows={3}
                  placeholder="a robot king on a dark throne, glowing orange eyes…"
                  className="mt-1.5 w-full resize-none rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[16px] font-medium outline-none transition focus:border-[var(--accent)]" />
                {promptError && <p role="alert" className="mt-1.5 text-[14px] font-semibold text-[var(--accent)]">{promptError}</p>}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {IDEAS.map((idea) => (
                    <button key={idea} type="button" onClick={() => setPrompt(idea)}
                      className="ink-btn rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-semibold">
                      {idea.split(",")[0]}
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-[14px] font-bold" id="style-label">Style</p>
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-labelledby="style-label">
                  {STYLES.map((s) => (
                    <button key={s.id} type="button" onClick={() => setStyle(s.id)} aria-pressed={style === s.id}
                      className={`ink-btn inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-bold ${
                        style === s.id ? "bg-[var(--ink)] text-[var(--bg)] shadow" : "border border-[var(--border)] bg-[var(--surface)]"
                      }`}>
                      <span aria-hidden="true" className="h-3 w-3 rounded-full shadow-inner"
                        style={{ background: `radial-gradient(circle at 32% 28%, #ffffff99, transparent 45%), ${s.dot}` }} />
                      {s.label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={startGenerate} disabled={generate.isPending}
                  className="paint-btn mt-6 flex w-full items-center justify-center gap-2 rounded-[20px] bg-[var(--accent)] px-5 py-4 text-[18px] font-black text-[var(--on-accent)]">
                  {generate.isPending ? <Loader2 className="animate-spin" size={22} /> : <Wand2 size={22} />}
                  {generate.isPending ? `Painting… ${genElapsed}s` : "Generate 3 variations"}
                </button>
                {genError && (
                  <div role="alert" className="pop-in mt-3 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface)] p-3.5">
                    <p className="text-[14px] font-semibold">{genError}</p>
                    <button type="button" onClick={startGenerate}
                      className="ink-btn mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 py-2 text-[14px] font-bold text-[var(--bg)]">
                      <RotateCcw size={15} /> Try again
                    </button>
                  </div>
                )}
                <p className="font-hand mt-3 text-[20px] leading-tight text-[var(--dim)]">subject low, top dark — your clock stays readable</p>
                {variationsBlock}
              </section>
            )}

            {tab === "add" && (
              <section aria-label="Add layers">
                <h2 className="font-serif-d text-[28px] font-extrabold leading-tight">
                  Throw stuff <span className="italic text-[var(--accent)]">on it.</span>
                </h2>
                <p className="font-hand mt-1 text-[21px] leading-tight text-[var(--dim)]">everything you add can be dragged, resized &amp; spun</p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={addText} className="paint-btn flex items-center justify-center gap-2 rounded-2xl bg-[var(--ink)] px-3 py-3.5 text-[15px] font-black text-[var(--bg)]">
                    <Type size={19} /> Text
                  </button>
                  <button type="button" onClick={() => fileLayerRef.current?.click()} className="paint-btn flex items-center justify-center gap-2 rounded-2xl bg-[var(--teal)] px-3 py-3.5 text-[15px] font-black text-white">
                    <ImagePlus size={19} /> Photo layer
                  </button>
                  <button type="button" onClick={addGradient} className="ink-btn flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[15px] font-extrabold">
                    <Palette size={18} /> Gradient wash
                  </button>
                  <button type="button" onClick={addFrame} className="ink-btn flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[15px] font-extrabold">
                    <Frame size={18} /> Frame
                  </button>
                </div>
                <button type="button" onClick={() => fileBgRef.current?.click()}
                  className="ink-btn mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-3 text-[15px] font-extrabold">
                  <Upload size={18} /> Upload your own background
                </button>

                <h3 className="mt-6 text-[15px] font-black">Stickers</h3>
                <div className="mt-2 grid grid-cols-6 gap-2">
                  {STICKERS.map((g) => {
                    const Icon = STICKER_ICONS[g] ?? Star;
                    return (
                      <button key={g} type="button" onClick={() => addSticker(g)} aria-label={`Add ${g} sticker`}
                        className="tab-btn grid aspect-square place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] hover:-rotate-6 hover:scale-110">
                        <Icon size={24} strokeWidth={2.1} className="text-[var(--ochre)]" fill="currentColor" fillOpacity={0.25} />
                      </button>
                    );
                  })}
                </div>

                <h3 className="mt-6 text-[15px] font-black">Shapes</h3>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {SHAPES.map((g) => {
                    const Icon = SHAPE_ICONS[g] ?? Circle;
                    return (
                      <button key={g} type="button" onClick={() => addShape(g)} aria-label={`Add ${g} shape`}
                        className="tab-btn flex flex-col items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[11px] font-extrabold capitalize hover:scale-105">
                        <Icon size={22} className="text-[var(--accent)]" fill="currentColor" fillOpacity={0.3} />
                        {g.replace("-shape", "")}
                      </button>
                    );
                  })}
                </div>

                <h3 className="mt-6 flex items-center gap-2 text-[15px] font-black"><Brush size={17} /> Paint</h3>
                <div className="mt-2.5 space-y-2.5">
                  {colorRow("Brush color", paintColor, setPaintColor)}
                  {sliderRow("Brush size", paintWidth, 0.006, 0.07, 0.002, setPaintWidth, (v) => `${Math.round(v * 1000)}`)}
                </div>
                <button type="button" aria-pressed={paintMode}
                  onClick={() => { setPaintMode((v) => !v); setBgMoveMode(false); }}
                  className={`paint-btn mt-3 flex w-full items-center justify-center gap-2 rounded-[20px] px-5 py-3.5 text-[16px] font-black ${
                    paintMode ? "bg-[var(--accent)] text-white" : "bg-[var(--surface2)] text-[var(--text)]"
                  }`}>
                  <Brush size={19} /> {paintMode ? "Painting… drag on the canvas" : "Paint on the canvas"}
                </button>

                <button type="button"
                  onClick={() => { updateDoc((d) => ({ ...d, layers: [] }), true, true); setSelectedId(null); setNotice("Canvas cleared — background kept."); }}
                  disabled={doc.layers.length === 0}
                  className="ink-btn mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[14px] font-bold text-[var(--dim)] disabled:opacity-40">
                  <Trash2 size={16} /> Clear all layers
                </button>
              </section>
            )}

            {tab === "layers" && (
              <section aria-label="Layer list">
                <h2 className="font-serif-d text-[28px] font-extrabold leading-tight">
                  The <span className="italic text-[var(--teal)]">stack.</span>
                </h2>
                <p className="font-hand mt-1 text-[21px] leading-tight text-[var(--dim)]">top of the list = front of the wallpaper</p>
                <button type="button" onClick={() => { setSelectedId(null); setBgMoveMode((v) => !v); setPaintMode(false); }}
                  aria-pressed={bgMoveMode}
                  className={`mt-4 flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left ${
                    bgMoveMode ? "border-[var(--accent)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"
                  }`}>
                  <Move size={19} className="shrink-0 text-[var(--accent)]" />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-extrabold">Background · {doc.bg.name || "Gradient"}</span>
                    <span className="block text-[12px] font-semibold text-[var(--dim)]">{bgMoveMode ? "drag the canvas to pan it" : "tap, then drag the canvas to pan"}</span>
                  </span>
                </button>
                {doc.layers.length === 0 && (
                  <p className="mt-4 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-4 text-center text-[14px] font-semibold text-[var(--dim)]">
                    No layers yet — hit Add and throw something on.
                  </p>
                )}
                <ul className="mt-3 space-y-2">
                  {[...doc.layers].reverse().map((layer) => (
                    <li key={layer.id}
                      className={`flex items-center gap-1 rounded-2xl border-2 px-2 py-1.5 transition-all ${
                        selectedId === layer.id ? "border-[var(--accent)] bg-[var(--surface)] shadow-md" : "border-transparent bg-[var(--surface)]/70"
                      }`}>
                      <button type="button" onClick={() => setSelectedId(layer.id)}
                        aria-label={`Select layer ${layer.name}`} aria-pressed={selectedId === layer.id}
                        className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1 text-left">
                        <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-black/20 shadow-inner"
                          style={{ background: layer.fill ?? layer.color ?? "#ccc" }} />
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-extrabold leading-tight">
                            {layer.kind === "text" ? `“${(layer.text ?? "Text").split("\n")[0]}”` : layer.name}
                          </span>
                          <span className="block text-[11px] font-bold uppercase tracking-wide text-[var(--dim)]">{layer.kind}</span>
                        </span>
                      </button>
                      <button type="button" aria-label={`Move ${layer.name} forward`} onClick={() => reorder(layer.id, 1)}
                        className="tab-btn grid h-9 w-8 place-items-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><ChevronUp size={17} /></button>
                      <button type="button" aria-label={`Move ${layer.name} backward`} onClick={() => reorder(layer.id, -1)}
                        className="tab-btn grid h-9 w-8 place-items-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><ChevronDown size={17} /></button>
                      <button type="button" aria-label={`${layer.visible ? "Hide" : "Show"} ${layer.name}`}
                        onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                        className="tab-btn grid h-9 w-8 place-items-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]">
                        {layer.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                      </button>
                      <button type="button" aria-label={`Delete ${layer.name}`} onClick={() => deleteLayer(layer.id)}
                        className="tab-btn grid h-9 w-8 place-items-center rounded-lg text-[var(--dim)] hover:bg-[var(--surface2)]"><Trash2 size={16} /></button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {tab === "saved" && (
              <section aria-label="Saved wallpapers">
                <h2 className="font-serif-d text-[28px] font-extrabold leading-tight">
                  My <span className="italic text-[var(--ochre)]">walls.</span>
                </h2>
                {saved.isPending && <p className="mt-4 text-[15px] font-semibold text-[var(--dim)]">Loading your collection…</p>}
                {saved.error && (
                  <p role="alert" className="mt-4 text-[15px] font-semibold text-[var(--accent)]">
                    Couldn't load your collection.{" "}
                    <button type="button" className="underline" onClick={() => saved.refetch()}>Retry</button>
                  </p>
                )}
                {saved.data && saved.data.wallpapers.length === 0 && (
                  <div className="mt-5 rounded-3xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center">
                    <ImagePlus className="mx-auto text-[var(--dim)]" size={34} />
                    <p className="font-hand mt-2 text-[24px] font-bold leading-tight">nothing here yet</p>
                    <p className="mt-1 text-[14px] font-medium text-[var(--dim)]">Download or save a wallpaper and it lands here, layers included.</p>
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 gap-3.5">
                  {saved.data?.wallpapers.map((wp, i) => (
                    <div key={wp.id} className="card-in relative" style={{ animationDelay: `${i * 50}ms` }}>
                      <button type="button" onClick={() => loadSaved(wp)} aria-label={`Open ${wp.title} in the editor`}
                        className="wall-card block w-full overflow-hidden rounded-[18px] text-left shadow-lg">
                        {wp.imageUrl ? (
                          <img src={wp.imageUrl} alt="" className="aspect-[9/14] w-full object-cover" loading="lazy" />
                        ) : (
                          <span className="grid aspect-[9/14] w-full place-items-center bg-[var(--surface2)] font-hand text-[22px]">no preview</span>
                        )}
                        <span className="block bg-[var(--surface)] px-3 py-2">
                          <span className="block truncate text-[14px] font-extrabold">{wp.title}</span>
                          <span className="block text-[12px] font-semibold text-[var(--dim)]">
                            {wp.kind === "ai" ? "AI" : "Example"}{wp.sizeLabel ? ` · ${wp.sizeLabel}` : ""} · {new Date(wp.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                          </span>
                        </span>
                      </button>
                      <button type="button" onClick={() => remove.mutate(wp.id)} aria-label={`Delete ${wp.title}`}
                        className="tab-btn absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </aside>

        {/* center stage */}
        <main className="dotgrid relative order-1 flex w-full min-w-0 flex-col items-center px-4 pb-6 pt-3 sm:px-6 lg:order-2 lg:overflow-y-auto lg:pb-10 lg:pt-6">
          <Splatter color="#e9a13b" className="drift pointer-events-none absolute left-3 top-10 h-16 w-16 opacity-25" />
          <Splatter color="#1f7a6d" className="drift pointer-events-none absolute bottom-16 right-3 h-20 w-20 opacity-20" style={{ ["--tilt" as string]: "14deg", animationDelay: "-4s" }} />
          <p className="rise-in font-hand mb-3 -rotate-1 text-center text-[23px] font-semibold leading-tight text-[var(--dim)]">
            {paintMode
              ? "paint mode — drag right on the wallpaper"
              : bgMoveMode
                ? "drag to pan the background"
                : selected
                  ? `${selected.name} selected — drag it, corner to resize, top handle to spin`
                  : "tap anything on the wallpaper to move it"}
          </p>

          {theme && (
            <div className="pop-in mb-4 flex max-w-full items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-white shadow-lg"
              style={{ background: `linear-gradient(120deg, ${theme.category.colors[0]}, ${theme.category.colors[1]})` }}>
              <span className="min-w-0 truncate text-[14px] font-black" style={{ textShadow: "0 1px 6px rgba(0,0,0,.4)" }}>
                {theme.displayName} <span className="font-bold text-white/80">· {theme.category.label}</span>
              </span>
              <button type="button" onClick={startGenerate} disabled={generate.isPending}
                aria-label={`Generate ${theme.displayName} wallpaper`}
                className="paint-btn flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-black text-black">
                {generate.isPending ? <Loader2 className="animate-spin" size={15} /> : <Wand2 size={15} />}
                {generate.isPending ? `${genElapsed}s` : "Generate"}
              </button>
              <button type="button" onClick={clearTheme} aria-label={`Remove ${theme.displayName} theme`}
                className="tab-btn grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/30 text-white">
                <X size={15} strokeWidth={2.6} />
              </button>
            </div>
          )}

          <div
            className={`relative ${sizeKey === "phone" ? "w-[min(80vw,350px)]" : sizeKey === "square" ? "w-[min(88vw,470px)]" : "w-[min(94vw,640px)]"}`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 left-1/2 z-30 h-6 w-24 -translate-x-1/2 -rotate-3 opacity-80"
              style={{
                background: "repeating-linear-gradient(45deg, #e9a13b 0 8px, #e9a13bcc 8px 16px)",
                clipPath: "polygon(2% 12%, 98% 0%, 100% 82%, 0% 100%)",
              }}
            />
            <div className="float-slow relative" style={{ ["--tilt" as string]: "-0.4deg" }}>
              <div
                ref={stageRef}
                role="application"
                aria-label={`Wallpaper canvas, ${currentTitle}. ${doc.layers.length} layers. Tap a layer to select and drag it.`}
                className={`relative overflow-hidden bg-black shadow-[0_36px_72px_rgba(32,26,20,.45),0_10px_24px_rgba(32,26,20,.3)] ${
                  sizeKey === "phone" ? "rounded-[44px] border-[10px] border-[#17130f]"
                    : sizeKey === "square" ? "rounded-[26px] border-[8px] border-[#17130f]"
                      : "rounded-[22px] border-[8px] border-[#17130f]"
                } ${paintMode ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
                style={{ touchAction: "none" }}
                onPointerDown={onStageDown}
                onPointerMove={onStageMove}
                onPointerUp={onStageUp}
                onPointerCancel={onStageUp}
              >
                <canvas
                  ref={canvasRef}
                  width={previewW}
                  height={previewH}
                  aria-hidden="true"
                  className="block w-full"
                  style={{ aspectRatio: `${size.w} / ${size.h}` }}
                />

                {/* snap guides */}
                {snap.v !== undefined && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-[var(--accent)]/80" style={{ left: `${snap.v * 100}%` }} />
                )}
                {snap.h !== undefined && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-20 h-[2px] bg-[var(--accent)]/80" style={{ top: `${(snap.h / aspect) * 100}%` }} />
                )}

                {/* selection box + handles */}
                {selected && selected.visible && (
                  <div
                    aria-hidden="true"
                    className="sel-box pointer-events-none absolute z-20 border-2 border-[var(--accent)]"
                    style={{
                      left: `${(selected.x - selected.w / 2) * 100}%`,
                      top: `${((selected.y - selected.h / 2) / aspect) * 100}%`,
                      width: `${selected.w * 100}%`,
                      height: `${(selected.h / aspect) * 100}%`,
                      transform: `rotate(${selected.rotation}deg)`,
                    }}
                  >
                    {(["-top-3.5 -left-3.5", "-top-3.5 -right-3.5", "-bottom-3.5 -left-3.5", "-bottom-3.5 -right-3.5"] as const).map((pos) => (
                      <span
                        key={pos}
                        role="button"
                        aria-label={`Resize ${selected.name}`}
                        className={`pointer-events-auto absolute ${pos} grid h-7 w-7 cursor-nwse-resize touch-none place-items-center`}
                        onPointerDown={(e) => startHandle(e, "resize")}
                      >
                        <span className="block h-4 w-4 rounded-full border-[2.5px] border-[var(--accent)] bg-white shadow-md transition-transform hover:scale-125" />
                      </span>
                    ))}
                    <span className="absolute -top-9 left-1/2 h-9 w-[2px] -translate-x-1/2 bg-[var(--accent)]/70" />
                    <span
                      role="button"
                      aria-label={`Rotate ${selected.name}`}
                      className="pointer-events-auto absolute -top-12 left-1/2 grid h-8 w-8 -translate-x-1/2 cursor-grab touch-none place-items-center rounded-full border-[2.5px] border-[var(--accent)] bg-white text-[var(--accent)] shadow-md transition-transform hover:scale-110 active:cursor-grabbing"
                      onPointerDown={(e) => startHandle(e, "rotate")}
                    >
                      <RotateCw size={15} strokeWidth={2.6} />
                    </span>
                  </div>
                )}

                {clockOn && sizeKey === "phone" && (
                  <div className="pointer-events-none absolute inset-0 z-10 text-white" aria-hidden="true">
                    <div className="absolute left-0 right-0 top-0 flex justify-center pt-2">
                      <span className="h-[22px] w-24 rounded-full bg-black" />
                    </div>
                    <div className="absolute left-5 top-12">
                      <p className="text-[13px] font-semibold text-white/90" style={{ textShadow: "0 1px 8px rgba(0,0,0,.6)" }}>{clockDate}</p>
                      <p className="text-[54px] font-extrabold leading-none tracking-tight" style={{ textShadow: "0 2px 18px rgba(0,0,0,.55)" }}>{clockTime}</p>
                    </div>
                    <div className="absolute bottom-6 left-6 grid h-11 w-11 place-items-center rounded-full bg-black/35 backdrop-blur-md"><Flashlight size={19} /></div>
                    <div className="absolute bottom-6 right-6 grid h-11 w-11 place-items-center rounded-full bg-black/35 backdrop-blur-md"><Camera size={19} /></div>
                    <div className="absolute bottom-1.5 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-white/85" />
                  </div>
                )}

                {generate.isPending && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/55 text-white backdrop-blur-[2px]">
                    <div className="shimmer pointer-events-none absolute inset-0" aria-hidden="true" />
                    <div className="relative">
                      <Splatter color="#e4572e" className="paint-spin h-24 w-24" />
                      <Wand2 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" size={30} />
                    </div>
                    <p className="font-hand mt-3 text-[28px] font-bold leading-none">{genPhase}</p>
                    <p className="mt-1.5 text-[13px] font-semibold text-white/80">{genElapsed}s · painting 3 variations</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="font-serif-d mt-4 text-center text-[19px] italic text-[var(--dim)]">
            {currentTitle} <span className="not-italic text-[13px] font-bold">· {doc.layers.length} layer{doc.layers.length === 1 ? "" : "s"} · {size.label}</span>
          </p>

          {notice && (
            <p role="status" className="pop-in mt-3 max-w-[560px] rounded-full bg-[var(--ink)] px-5 py-2.5 text-center text-[14px] font-semibold text-[var(--bg)] shadow-lg">
              {notice}
            </p>
          )}
        </main>

        {/* inspector */}
        <aside className="order-3 w-full min-w-0 px-4 pb-36 pt-2 sm:px-6 lg:order-3 lg:overflow-y-auto lg:pb-10 lg:pl-2" aria-label="Inspector">
          {selected ? (
            <section key={selected.id} className="panel-in" aria-label={`Edit ${selected.name}`}>
              <h2 className="font-serif-d text-[26px] font-extrabold leading-tight">
                {selected.kind === "text" ? "Words." : `${selected.name}.`}
              </h2>
              <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--dim)]">{selected.kind} layer</p>

              <div className="mt-4 space-y-3">
                {selected.kind === "text" && (
                  <>
                    <label htmlFor="layer-text" className="block text-[13px] font-bold">Text</label>
                    <textarea id="layer-text" value={selected.text ?? ""} rows={2}
                      onChange={(e) => updateLayer(selected.id, { text: e.target.value })}
                      className="w-full resize-none rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[16px] font-semibold outline-none focus:border-[var(--accent)]" />
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Text font">
                      {FONTS.map((f) => (
                        <button key={f.id} type="button" aria-pressed={selected.font === f.id}
                          onClick={() => updateLayer(selected.id, { font: f.id })}
                          className={`tab-btn rounded-full px-3 py-1.5 text-[14px] font-bold ${
                            selected.font === f.id ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] bg-[var(--surface)]"
                          } ${f.id === "caveat" ? "font-hand text-[19px]" : f.id === "playfair" ? "font-serif-d italic" : f.id === "bebas" ? "font-poster tracking-wide" : ""}`}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {colorRow("Text color", selected.color ?? "#ffffff", (c) => updateLayer(selected.id, { color: c }))}
                    {sliderRow("Outline", selected.outline ?? 0, 0, 1, 0.01, (v) => updateLayer(selected.id, { outline: v }), (v) => `${Math.round(v * 100)}%`)}
                    {sliderRow("Shadow", selected.shadow ?? 0, 0, 1, 0.01, (v) => updateLayer(selected.id, { shadow: v }), (v) => `${Math.round(v * 100)}%`)}
                  </>
                )}
                {(selected.kind === "sticker" || selected.kind === "shape") &&
                  colorRow("Fill", selected.fill ?? "#e4572e", (c) => updateLayer(selected.id, { fill: c }))}
                {selected.kind === "paint" && (
                  <>
                    {colorRow("Brush color", selected.color ?? "#e4572e", (c) => updateLayer(selected.id, { color: c }))}
                    {sliderRow("Thickness", selected.thickness ?? 0.02, 0.004, 0.08, 0.002, (v) => updateLayer(selected.id, { thickness: v }), (v) => `${Math.round(v * 1000)}`)}
                  </>
                )}
                {selected.kind === "gradient" && (
                  <>
                    {colorRow("From", selected.color ?? "#e4572e", (c) => updateLayer(selected.id, { color: c }))}
                    {colorRow("To", selected.color2 ?? "#2b1b3d", (c) => updateLayer(selected.id, { color2: c }))}
                    {sliderRow("Direction", selected.angle ?? 180, 0, 360, 1, (v) => updateLayer(selected.id, { angle: v }), (v) => `${Math.round(v)}°`)}
                  </>
                )}
                {selected.kind === "frame" && (
                  <>
                    {colorRow("Frame color", selected.color ?? "#ffffff", (c) => updateLayer(selected.id, { color: c }))}
                    {sliderRow("Inset", selected.inset ?? 0.035, 0, 0.14, 0.002, (v) => updateLayer(selected.id, { inset: v }), (v) => `${Math.round(v * 100)}%`)}
                    {sliderRow("Line", selected.lineWidth ?? 0.008, 0.002, 0.04, 0.001, (v) => updateLayer(selected.id, { lineWidth: v }), (v) => `${Math.round(v * 1000)}`)}
                    {sliderRow("Corners", selected.radius ?? 0.05, 0, 0.16, 0.005, (v) => updateLayer(selected.id, { radius: v }), (v) => `${Math.round(v * 100)}%`)}
                  </>
                )}
                {selected.kind === "image" &&
                  sliderRow("Corners", selected.radius ?? 0.06, 0, 0.5, 0.01, (v) => updateLayer(selected.id, { radius: v }), (v) => `${Math.round(v * 100)}%`)}

                {sliderRow("Size", selected.w, 0.04, 1.4, 0.005, (v) => {
                  const ratio = selected.h / Math.max(0.001, selected.w);
                  updateLayer(selected.id, { w: v, h: v * ratio });
                }, (v) => `${Math.round(v * 100)}%`)}
                {sliderRow("Rotation", selected.rotation, -180, 180, 1, (v) => updateLayer(selected.id, { rotation: v }), (v) => `${Math.round(v)}°`)}
                {sliderRow("Opacity", selected.opacity, 0.05, 1, 0.01, (v) => updateLayer(selected.id, { opacity: v }), (v) => `${Math.round(v * 100)}%`)}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => duplicateLayer(selected.id)}
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[14px] font-extrabold">
                  <Copy size={16} /> Duplicate
                </button>
                <button type="button" onClick={() => deleteLayer(selected.id)}
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[14px] font-extrabold text-[var(--accent)]">
                  <Trash2 size={16} /> Delete
                </button>
                <button type="button" onClick={() => reorder(selected.id, 1)}
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[14px] font-extrabold">
                  <ArrowUp size={16} /> Bring forward
                </button>
                <button type="button" onClick={() => reorder(selected.id, -1)}
                  className="ink-btn flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 text-[14px] font-extrabold">
                  <ArrowDown size={16} /> Send backward
                </button>
              </div>
              <button type="button" onClick={() => updateLayer(selected.id, { x: 0.5 })}
                className="ink-btn mt-2 w-full rounded-full bg-[var(--surface2)] py-2.5 text-[14px] font-extrabold">
                Center horizontally
              </button>
              <button type="button" onClick={() => setSelectedId(null)}
                className="font-hand mt-3 w-full text-center text-[20px] font-semibold text-[var(--dim)]">
                done — back to the background
              </button>
            </section>
          ) : (
            <section className="panel-in" aria-label="Background controls">
              <h2 className="font-serif-d text-[26px] font-extrabold leading-tight">
                The <span className="italic text-[var(--teal)]">background.</span>
              </h2>
              <p className="truncate text-[13px] font-bold text-[var(--dim)]">{doc.bg.name || "Gradient"}</p>

              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Background type">
                {(["image", "gradient", "solid"] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={doc.bg.type === t}
                    onClick={() => updateBg({ type: t })}
                    className={`tab-btn rounded-full px-3.5 py-1.5 text-[13px] font-extrabold capitalize ${
                      doc.bg.type === t ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] bg-[var(--surface)]"
                    }`}>
                    {t === "image" ? "Photo" : t}
                  </button>
                ))}
                <button type="button" aria-pressed={bgMoveMode}
                  onClick={() => { setBgMoveMode((v) => !v); setPaintMode(false); }}
                  className={`tab-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${
                    bgMoveMode ? "bg-[var(--accent)] text-white" : "border border-[var(--border)] bg-[var(--surface)]"
                  }`}>
                  <Move size={15} /> Pan by dragging
                </button>
              </div>

              {doc.bg.type !== "image" && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Gradient presets">
                    {GRADIENT_PRESETS.map(([name, c1, c2]) => (
                      <button key={name} type="button" aria-label={`Gradient preset ${name}`}
                        onClick={() => updateBg({ type: "gradient", color: c1, color2: c2, name })}
                        className="tab-btn h-10 w-14 rounded-xl border border-black/15 shadow-inner hover:scale-105"
                        style={{ background: `linear-gradient(150deg, ${c1}, ${c2})` }} />
                    ))}
                  </div>
                  {colorRow(doc.bg.type === "solid" ? "Color" : "From", doc.bg.color, (c) => updateBg({ color: c }))}
                  {doc.bg.type === "gradient" && colorRow("To", doc.bg.color2, (c) => updateBg({ color2: c }))}
                  {doc.bg.type === "gradient" &&
                    sliderRow("Direction", doc.bg.angle, 0, 360, 1, (v) => updateBg({ angle: v }), (v) => `${Math.round(v)}°`)}
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {doc.bg.type === "image" && (
                  <>
                    {sliderRow("Zoom", doc.bg.zoom, 1, 3, 0.01, (v) => updateBg({ zoom: v }), (v) => `${v.toFixed(2)}×`)}
                    {sliderRow("Pan ↔", doc.bg.panX, -0.5, 0.5, 0.005, (v) => updateBg({ panX: v }), (v) => `${Math.round(v * 100)}`)}
                    {sliderRow("Pan ↕", doc.bg.panY, -0.8, 0.8, 0.005, (v) => updateBg({ panY: v }), (v) => `${Math.round(v * 100)}`)}
                    {sliderRow("Blur", doc.bg.blur, 0, 1, 0.01, (v) => updateBg({ blur: v }), (v) => `${Math.round(v * 100)}%`)}
                    {sliderRow("Brightness", doc.bg.brightness, 0.4, 1.6, 0.01, (v) => updateBg({ brightness: v }), (v) => `${Math.round(v * 100)}%`)}
                    {sliderRow("Contrast", doc.bg.contrast, 0.4, 1.6, 0.01, (v) => updateBg({ contrast: v }), (v) => `${Math.round(v * 100)}%`)}
                    {sliderRow("Saturation", doc.bg.saturate, 0, 2, 0.01, (v) => updateBg({ saturate: v }), (v) => `${Math.round(v * 100)}%`)}
                  </>
                )}
                {sliderRow("Darken top", doc.bg.darkenTop, 0, 1, 0.01, (v) => updateBg({ darkenTop: v }), (v) => `${Math.round(v * 100)}%`)}
                {sliderRow("Glow", doc.bg.glow, 0, 1, 0.01, (v) => updateBg({ glow: v }), (v) => `${Math.round(v * 100)}%`)}
                {sliderRow("Grain", doc.bg.grain, 0, 1, 0.01, (v) => updateBg({ grain: v }), (v) => `${Math.round(v * 100)}%`)}
                {sliderRow("Vignette", doc.bg.vignette, 0, 1, 0.01, (v) => updateBg({ vignette: v }), (v) => `${Math.round(v * 100)}%`)}
              </div>
              <p className="font-hand mt-3 text-[20px] leading-tight text-[var(--dim)]">darken-top keeps the clock readable</p>
            </section>
          )}

          <div className="mt-7 border-t-2 border-dashed border-[var(--border)] pt-5">
            <button type="button" onClick={download}
              className="paint-btn flex w-full items-center justify-center gap-2 rounded-[20px] bg-[var(--teal)] px-5 py-4 text-[17px] font-black text-white">
              <Download size={21} /> Download {size.w}×{size.h} PNG
            </button>
            <button type="button" onClick={saveOnly} disabled={save.isPending}
              className="ink-btn mt-2.5 flex w-full items-center justify-center gap-2 rounded-[20px] border-2 border-[var(--ink)]/50 bg-[var(--surface)] px-5 py-3 text-[15px] font-extrabold">
              <Bookmark size={18} /> {save.isPending ? "Saving…" : "Save to My walls"}
            </button>
            <button type="button"
              onClick={() => {
                pushHistory(doc, true);
                setDoc({ bg: defaultBg(EXAMPLES[0]!.src, EXAMPLES[0]!.name), layers: [] });
                setSelectedId(null);
                setAiMeta(null);
                setNotice("Fresh canvas.");
              }}
              className="ink-btn mt-2.5 flex w-full items-center justify-center gap-2 rounded-full py-2 text-[14px] font-bold text-[var(--dim)]">
              <RotateCcw size={15} /> Reset everything
            </button>
          </div>
        </aside>
      </div>

      {/* mobile bottom bar */}
      <nav aria-label="Studio tools"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-6 px-1 pt-1">
          {tabs.map(({ id, label, short, Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-label={label} aria-pressed={tab === id}
              className={`tab-btn flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-extrabold ${
                tab === id ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}>
              <Icon size={22} strokeWidth={2.3} />
              {short}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
