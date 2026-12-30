# Data Plan

## Context provenance
- `Make a website that makes wallpapers. The website needs good design. Both AI and templates` (verbatim request)
- Accepted proposal: Canva-style studio, tool rail left, phone canvas center with clock overlay so top stays open, controls right; type an idea, pick style/size, generate variations, tweak, download at phone resolution; human design touches, no filler text.
- Standing preference: phone wallpapers minimalist with scenery, character/subject lower, top-left/top open for clock/widgets; no decorative tiny text; not plain, not vibe-coded.

## Tested sources
### ctx.tool.generate_media (AI generation)
**Used by**: generateWallpaper action (variations), stored as owned blobs, persisted in wallpapers table
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-gen.ts` calling ctx.tool.generate_media(prompt,{orientation:'portrait'})
**Sample output**: probe mode refuses: `ctx.tool.generate_media is not available in probe mode — requires a built web artifact`. SDK types confirm signature generate_media(prompt, {orientation}) -> {blobKey,url,contentType,bytes}, stored in this Space's ctx.blobs with own-origin URL.
**Processing**: prompt is wrapped server-side with wallpaper composition rules (subject lower third, dark open top for clock, no text/watermark), style preset appended; orientation from chosen size. Errors return a plain failure the UI shows with retry; templates never depend on it. Verified after build via artifact.invoke_action on the sandbox DB.

### Procedural template scenes (no external data)
Six canvas-rendered templates (dark techy robot, blocky voxel world, deep space planet, minimal peaks, paint-flow abstract, golden coast landscape), each parameterized by editable palette colors, text overlay, grain/vignette/glow. Rendered identically in preview and export canvas, so downloads are real PNGs at 1080x1920 / 1920x1080 / 1080x1080.

## Long-term data behavior
- **Refresh policy**: none; user-created only.
- **Growth**: wallpapers table grows with generations and saved exports; deletable from Saved.
- **Ordering**: newest first.
- **Time semantics**: created_at instant, rendered viewer-local.

## Rejected approaches
- **Tried**: probing generate_media pre-build.
  **Why rejected**: unavailable in probe mode; verify post-build instead and ship honest error/retry UI.
- **Stock photos as templates**: rejected — templates must be genuinely customizable (palette/effects/text), which procedural scenes allow and photos do not.

## v2 mega customizer (2026-12-26)
- Real example wallpapers: 8 photographs downloaded from Wikimedia Commons (1280px renditions, owned bytes in client/src/assets/examples/): Milky Way over Oeschinensee (Giles Laurent, CC BY-SA 4.0), Sunrise Over an Ocean of Fog (public domain), Golden sunset coastal cliffs Porto de Mós (CC BY 2.0), Neon in the streets of Shibuya (CC BY 2.0), PIXNIO aurora borealis (CC0), Sand dunes Libyan Desert (Vyacheslav Argenberg, CC BY 4.0), Crab Nebula Hubble (public domain), Karst peaks sea of clouds Vang Vieng (CC BY-SA 4.0). Credits shown in Examples panel.
- Editor: layer doc {bg, layers[]} rendered by one canvas routine for preview + full-res export; saved in configJson (limit raised) so My walls reopen fully editable. Uploads downscaled client-side to data URLs inside the doc.

## v3 themes (2026-12-26)
- Theme catalog in client/src/themes.ts: 190 named themes across Video games, Movies, Books, Anime, TV, Music, Sports, Nature & places, Aesthetics, Seasons & holidays. Each carries a palette + original scene guidance (world/colors/mood/scenery) sent with generation; custom free-text themes supported; favorites/recents in localStorage.
- generateWallpaper now takes themeName/themeCategory/themeGuidance + optional idea; theme-only uses an iconic-scene default. If all generations are refused for a theme, it retries once as an original inspired-by-the-world scene and returns fallbackUsed so the UI says so plainly.

## v3 correction (2026-12-26, supersedes catalog above)
- User corrected: no list of named themes (infinite). Small category list only — Video Game, Movie, Book, Anime/TV, Music, Sport, Place/Vibe, Other — click a category, type the specific theme. Category supplies generation guidance + default style; typed theme + optional scene idea + style drive generation; category alone generates a generic strong scene. Inspired-by fallback retained.
