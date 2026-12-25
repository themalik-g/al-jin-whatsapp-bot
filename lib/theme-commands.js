// ─────────────────────────────────────────────
// Al-Jin · lib/theme-commands.js
// Every chat theme option as its own command. Data only (no packages), so the
// router, help menu and command counter can all read it.
// ─────────────────────────────────────────────
// Preset Wallpaper configurations (High Resolution Curated Wallpapers)
export const WALLPAPER_PRESETS = [
  { id: 1, name: 'Aesthetic Mountain', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1080&q=80' },
  { id: 2, name: 'Neon Cyberpunk', url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1080&q=80' },
  { id: 3, name: 'Nature Forest', url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1080&q=80' },
  { id: 4, name: 'Starry Galaxy', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1080&q=80' },
  { id: 5, name: 'Sunset Beach', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1080&q=80' },
  { id: 6, name: 'Dark Minimalist', url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=1080&q=80' },
  { id: 7, name: 'Deep Space', url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=1080&q=80' },
  { id: 8, name: 'Neon Waves', url: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=1080&q=80' },
  { id: 9, name: 'Forest Fog', url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=1080&q=80' },
  { id: 10, name: 'Abstract Gradient', url: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=1080&q=80' },
];

export const COLORS = ['Default', 'WhatsApp-Green', 'Royal-Blue', 'Pearl-Indigo', 'Dark-Cerulean', 'Tyrian-Purple',
  'Dune-Mono', 'Sunset-Orange', 'Charcoal-Green', 'Merino-Teal', 'Persian-Plum', 'Brown', 'Cream', 'Emerald',
  'Lemon', 'Lime', 'Pink', 'Red', 'Sunrise-Orange', 'Warm-Yellow'];
export const STOCK = ['sunset', 'copper_blue', 'neon_dusk', 'fresh_rose', 'orange', 'morning', 'peach', 'bloom', 'dusk',
  'laser', 'violet', 'leak', 'lilac', 'night', 'space', 'blue_gray', 'muk', 'late_night'];
export const ANIMATED = ['gradient', 'iridescent', 'aurora', 'lavaLamp'];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// { verb, args: what .wp would receive, desc, shortcut? }
export const THEME_COMMANDS = [
  ...WALLPAPER_PRESETS.map((w) => ({ verb: `preset${slug(w.name)}`, args: [String(w.id)], desc: `${w.name} photo wallpaper`, shortcut: `wp${w.id}` })),
  ...COLORS.map((c) => ({ verb: `theme${slug(c)}`, args: ['color', c], desc: `${c} chat colors` })),
  ...STOCK.map((n) => ({ verb: `wall${slug(n)}`, args: ['stock', n], desc: `WhatsApp ${n} wallpaper` })),
  ...ANIMATED.map((n) => ({ verb: `live${slug(n)}`, args: ['anim', n], desc: `Animated ${n} wallpaper` })),
  { verb: 'solidwall', args: ['solid'], desc: 'One-color wallpaper', usage: '<#hex> [#dark]' },
];
// another name for .resetwp
export const THEME_OFF = 'themeoff';
