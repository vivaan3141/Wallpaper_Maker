// Theme categories: a small list, on purpose. There are infinite specific
// themes (every game, movie, book…), so the user picks a category and types
// the specific theme. The category supplies the generation guidance — what
// kind of world to infer, its colors/mood/scenery — and the typed name is
// what the model keys recognition on.

export type ThemeStyle =
  | "cinematic" | "anime" | "minimal" | "painterly"
  | "photo" | "neon" | "blocky" | "retro";

export interface ThemeCategory {
  id: string;
  label: string;        // tile label, e.g. "Video Game"
  question: string;     // prompt after picking, e.g. "Which video game?"
  placeholder: string;  // one example, e.g. "Minecraft, Zelda, Elden Ring…"
  colors: [string, string];
  style: ThemeStyle;
  // Guidance when a specific theme is typed: {name} is replaced.
  guidance: string;
  // Guidance when only the category is picked (no theme typed yet).
  genericGuidance: string;
}

export const THEME_CATEGORIES: ThemeCategory[] = [
  {
    id: "game", label: "Video Game", question: "Which video game?",
    placeholder: "Minecraft, Zelda, Elden Ring…",
    colors: ["#3f9e4d", "#14424e"], style: "cinematic",
    guidance: "the world of the video game {name}: its characters, iconic scenery, props, art direction and color palette, instantly recognizable to anyone who has played it",
    genericGuidance: "an epic video game world: a hero character, iconic scenery and props, bold game-art colors and dramatic lighting",
  },
  {
    id: "movie", label: "Movie", question: "Which movie?",
    placeholder: "Dune, Star Wars, Spider-Verse…",
    colors: ["#c0392b", "#2b1b3d"], style: "cinematic",
    guidance: "the world of the movie {name}: its characters, iconic locations, costumes, color grading and mood, like a frame from the film itself",
    genericGuidance: "a blockbuster movie scene: a hero in an iconic location, cinematic color grading, dramatic light and scale",
  },
  {
    id: "book", label: "Book", question: "Which book?",
    placeholder: "Percy Jackson, The Hobbit, Mistborn…",
    colors: ["#7a4a21", "#2e4a2e"], style: "painterly",
    guidance: "the world of the book {name} as a reader imagines it: its characters, iconic places, symbols, colors and mood, rich storybook detail",
    genericGuidance: "a storybook fantasy world: a young hero, a magical landscape, rich painterly detail and wonder",
  },
  {
    id: "anime-tv", label: "Anime / TV", question: "Which anime or show?",
    placeholder: "Naruto, One Piece, Stranger Things…",
    colors: ["#e4572e", "#7b2ff7"], style: "anime",
    guidance: "the world of {name}: its characters, iconic scenery, color palette and mood, in the show's own art style",
    genericGuidance: "an anime hero in a vivid animated world, bold colors, dramatic sky and dynamic composition",
  },
  {
    id: "music", label: "Music", question: "Which artist, band or genre?",
    placeholder: "lo-fi beats, jazz, a favorite band…",
    colors: ["#7b2ff7", "#10131f"], style: "neon",
    guidance: "the sound and world of {name} made visual: its era, instruments, stage energy, colors and mood — no readable text or logos",
    genericGuidance: "a live music stage at its peak: instruments, stage lights, crowd silhouettes and electric color",
  },
  {
    id: "sport", label: "Sport", question: "Which sport or team?",
    placeholder: "basketball, F1, your team…",
    colors: ["#1f7a6d", "#e9a13b"], style: "photo",
    guidance: "{name} at its most iconic: the arena, the gear, the colors and the peak-action moment, dramatic sports photography",
    genericGuidance: "a stadium at peak moment: floodlights, confetti, an athlete mid-action, dramatic sports photography",
  },
  {
    id: "place-vibe", label: "Place / Vibe", question: "Which place or vibe?",
    placeholder: "Neon Tokyo, cottagecore, the Alps…",
    colors: ["#2b8acb", "#7fd4c1"], style: "photo",
    guidance: "{name}: its scenery, light, colors and atmosphere, beautiful enough to live on a lock screen",
    genericGuidance: "a breathtaking place at golden hour: dramatic scenery, rich color and calm open sky",
  },
  {
    id: "other", label: "Other", question: "What's the theme?",
    placeholder: "anything at all — a hobby, a fandom, a dream…",
    colors: ["#e9a13b", "#e4572e"], style: "cinematic",
    guidance: "the world of {name}: its most iconic scenery, colors, characters or objects and mood, instantly recognizable to a fan",
    genericGuidance: "a bold, beautiful scene with a clear subject, rich color and dramatic light",
  },
];

export interface Theme {
  category: ThemeCategory;
  name: string; // typed theme; "" when only a category is picked
  displayName: string; // name, or the category label when name is empty
  guidance: string;
}

export const buildTheme = (category: ThemeCategory, rawName: string): Theme => {
  const name = rawName.trim();
  return {
    category,
    name,
    displayName: name || category.label,
    guidance: name
      ? category.guidance.replace("{name}", name)
      : category.genericGuidance,
  };
};
