import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const wallpaperOut = z.object({
  id: z.number(),
  title: z.string(),
  kind: z.enum(["ai", "template"]),
  prompt: z.string(),
  style: z.string(),
  sizeLabel: z.string(),
  imageUrl: z.string().nullable(),
  configJson: z.string(),
  createdAt: z.string(),
});

type Row = typeof schema.wallpapers.$inferSelect;

async function toOut(ctx: Ctx, row: Row): Promise<z.infer<typeof wallpaperOut>> {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    prompt: row.prompt,
    style: row.style,
    sizeLabel: row.sizeLabel,
    imageUrl: row.blobKey ? await ctx.blobs.getUrl(row.blobKey) : null,
    configJson: row.configJson,
    createdAt: row.createdAt.toISOString(),
  };
}

const STYLE_PROMPTS: Record<string, string> = {
  cinematic: "cinematic lighting, rich detail, dramatic atmosphere, high-end digital painting",
  anime: "anime illustration style, clean shapes, vivid color, soft cel shading",
  minimal: "minimalist flat illustration, lots of negative space, limited palette, calm composition",
  painterly: "visible oil-paint brush strokes, painterly texture, hand-painted feel",
  photo: "photorealistic, shot on a full-frame camera, natural light, sharp detail",
  neon: "dark scene with neon rim light, glowing accents, moody contrast",
  blocky: "blocky voxel game art style, chunky cubes, bright saturated colors",
  retro: "retro poster art, grainy print texture, bold shapes, limited ink colors",
};

const VARIATION_NUDGES = [
  "wide establishing composition",
  "closer, more dramatic framing of the subject",
  "different time of day and moodier light",
  "bolder color palette, stronger contrast",
];

export const Actions = {
  listWallpapers: defineAction({
    description: "Lists saved and AI-generated wallpapers, newest first.",
    request: z.object({ limit: z.number().int().positive().max(100).default(60) }),
    response: z.object({ wallpapers: z.array(wallpaperOut) }),
    async handler(ctx, args) {
      const rows = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.wallpapers)
        .orderBy(desc(schema.wallpapers.id))
        .limit(args.limit);
      return { wallpapers: await Promise.all(rows.map((r) => toOut(ctx, r))) };
    },
  }),

  generateWallpaper: defineAction({
    description:
      "Generates AI wallpaper variations from a theme (a named game, movie, book, or any world) and/or a prompt and style, saves them, and returns them. Falls back to an inspired-by-the-world scene if the exact theme is refused.",
    request: z.object({
      prompt: z.string().trim().max(400).default(""),
      themeName: z.string().trim().max(80).default(""),
      themeCategory: z.string().trim().max(40).default(""),
      themeGuidance: z.string().trim().max(500).default(""),
      style: z.enum([
        "cinematic",
        "anime",
        "minimal",
        "painterly",
        "photo",
        "neon",
        "blocky",
        "retro",
      ]),
      orientation: z.enum(["portrait", "landscape", "square"]),
      sizeLabel: z.string().max(40).default(""),
      count: z.number().int().min(1).max(4).default(3),
    }),
    response: z.object({
      wallpapers: z.array(wallpaperOut),
      fallbackUsed: z.boolean(),
      themeName: z.string(),
    }),
    async handler(ctx, args) {
      if (!args.prompt && !args.themeName && !args.themeCategory) {
        throw new Error("Pick a theme category or describe the wallpaper first.");
      }
      const db = ctx.db<typeof schema>();
      const composition =
        args.orientation === "portrait"
          ? "Vertical phone wallpaper composition: the main subject sits in the lower half of the frame, the top third is dark, calm and mostly empty so a phone clock and widgets stay readable over it."
          : args.orientation === "landscape"
            ? "Wide desktop wallpaper composition: subject off to one side, calm uncluttered space across the rest of the frame for desktop icons."
            : "Square wallpaper composition: subject in the lower half, calm open space at the top.";
      const tail = `${STYLE_PROMPTS[args.style] ?? ""}. ${composition} No text, no words, no letters, no watermark, no logo, no phone frame, no UI.`;

      const themePart = args.themeName
        ? `A wallpaper themed around ${args.themeName}${args.themeCategory ? ` (${args.themeCategory})` : ""}. ` +
          (args.themeGuidance
            ? `The world: ${args.themeGuidance}. Make it unmistakably feel like that world through its scenery, colors, props and mood. `
            : "Make it unmistakably feel like that world through its scenery, colors, props and mood. ")
        : args.themeCategory
          ? `A ${args.themeCategory} themed wallpaper. The world: ${args.themeGuidance || "iconic scenery, rich color and a clear mood"}. `
          : "";
      const ideaPart = args.prompt
        ? `Scene: ${args.prompt}.`
        : args.themeName || args.themeCategory
          ? "Scene: the most iconic, instantly recognizable moment or vista from that world, dramatic and wallpaper-worthy."
          : "";
      const base = `${themePart}${ideaPart} ${tail}`;

      // Inspired-by fallback: same world-feel (guidance carries scenery,
      // colors, mood in original terms) without naming the franchise or
      // asking for its exact characters.
      const fallbackBase =
        `An original wallpaper scene inspired by a beloved ${args.themeCategory || "fictional"} world: ` +
        `${args.themeGuidance || "rich scenery, a strong color palette and a clear mood"}. ` +
        (args.prompt
          ? `Scene idea, with original characters only: ${args.prompt}. `
          : "An iconic-feeling vista, dramatic and wallpaper-worthy. ") +
        `Original characters and designs only, no copyrighted characters. ${tail}`;

      type Made = PromiseFulfilledResult<Awaited<ReturnType<typeof ctx.tool.generate_media>>>;
      const runBatch = async (promptBase: string): Promise<{ made: Made[]; reason: string }> => {
        const settled = await Promise.allSettled(
          Array.from({ length: args.count }, (_, i) =>
            ctx.tool.generate_media(
              i === 0 ? promptBase : `${promptBase} Variation: ${VARIATION_NUDGES[i - 1] ?? "a fresh take"}.`,
              { orientation: args.orientation },
            ),
          ),
        );
        const first = settled.find((s) => s.status === "rejected");
        return {
          made: settled.filter((s): s is Made => s.status === "fulfilled"),
          reason:
            first && first.status === "rejected" && first.reason instanceof Error
              ? first.reason.message
              : "unknown error",
        };
      };

      let { made, reason } = await runBatch(base);
      let fallbackUsed = false;
      if (made.length === 0 && (args.themeName || args.themeCategory)) {
        const retry = await runBatch(fallbackBase);
        if (retry.made.length > 0) {
          made = retry.made;
          fallbackUsed = true;
        } else {
          reason = retry.reason;
        }
      }
      if (made.length === 0) {
        throw new Error(
          args.themeName
            ? `AI generation failed for the ${args.themeName} theme (${reason}), even as an inspired-by scene. Try a different idea or theme.`
            : `AI generation failed (${reason}). Try again, or use an example meanwhile.`,
        );
      }

      const displayPrompt = args.themeName
        ? args.prompt
          ? `${args.themeName}: ${args.prompt}`
          : args.themeName
        : args.prompt || args.themeCategory;
      const title = displayPrompt.length > 64 ? `${displayPrompt.slice(0, 64)}…` : displayPrompt;
      const rows: Row[] = [];
      for (const m of made) {
        const [row] = await db
          .insert(schema.wallpapers)
          .values({
            title,
            kind: "ai",
            prompt: displayPrompt,
            style: args.style,
            sizeLabel: args.sizeLabel,
            blobKey: m.value.blobKey,
            configJson: "{}",
          })
          .returning();
        if (row) rows.push(row);
      }
      ctx.invalidateQueries();
      return {
        wallpapers: await Promise.all(rows.map((r) => toOut(ctx, r))),
        fallbackUsed,
        themeName: args.themeName || args.themeCategory,
      };
    },
  }),

  saveWallpaper: defineAction({
    description:
      "Saves a finished wallpaper (template design or edited AI image) with a preview image and its editor settings.",
    request: z.object({
      title: z.string().trim().min(1).max(80),
      kind: z.enum(["ai", "template"]),
      prompt: z.string().max(400).default(""),
      style: z.string().max(40).default(""),
      sizeLabel: z.string().max(40).default(""),
      configJson: z.string().max(3000000).default("{}"),
      imageBase64: z.string().max(4_000_000).optional(),
      imageMime: z.enum(["image/jpeg", "image/png"]).default("image/jpeg"),
    }),
    response: z.object({ wallpaper: wallpaperOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let blobKey: string | null = null;
      if (args.imageBase64) {
        blobKey = `saved/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${
          args.imageMime === "image/png" ? "png" : "jpg"
        }`;
        const bytes = Uint8Array.from(atob(args.imageBase64), (c) => c.charCodeAt(0));
        await ctx.blobs.put(blobKey, bytes, { contentType: args.imageMime });
      }
      const [row] = await db
        .insert(schema.wallpapers)
        .values({
          title: args.title,
          kind: args.kind,
          prompt: args.prompt,
          style: args.style,
          sizeLabel: args.sizeLabel,
          blobKey,
          configJson: args.configJson,
        })
        .returning();
      if (!row) throw new Error("Couldn't save that wallpaper. Try again.");
      ctx.invalidateQueries();
      return { wallpaper: await toOut(ctx, row) };
    },
  }),

  deleteWallpaper: defineAction({
    description: "Deletes a saved wallpaper and its image.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .select()
        .from(schema.wallpapers)
        .where(eq(schema.wallpapers.id, args.id));
      if (row?.blobKey) await ctx.blobs.delete(row.blobKey).catch(() => undefined);
      await db.delete(schema.wallpapers).where(eq(schema.wallpapers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
