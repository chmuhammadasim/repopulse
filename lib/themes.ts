export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  background: string;
  border: string;
  title: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  accent3: string;
  positive: string;
  negative: string;
  gradient: [string, string];
}

export const THEMES: Theme[] = [
  {
    id: "github-dark",
    name: "GitHub Dark",
    dark: true,
    background: "#0d1117",
    border: "#30363d",
    title: "#58a6ff",
    text: "#c9d1d9",
    muted: "#8b949e",
    accent: "#3fb950",
    accent2: "#bc8cff",
    accent3: "#39c5cf",
    positive: "#3fb950",
    negative: "#f85149",
    gradient: ["#58a6ff", "#bc8cff"],
  },
  {
    id: "github-light",
    name: "GitHub Light",
    dark: false,
    background: "#ffffff",
    border: "#d0d7de",
    title: "#0969da",
    text: "#1f2328",
    muted: "#656d76",
    accent: "#1a7f37",
    accent2: "#8250df",
    accent3: "#1b7c83",
    positive: "#1a7f37",
    negative: "#cf222e",
    gradient: ["#0969da", "#8250df"],
  },
  {
    id: "dracula",
    name: "Dracula",
    dark: true,
    background: "#282a36",
    border: "#44475a",
    title: "#bd93f9",
    text: "#f8f8f2",
    muted: "#8d93b0",
    accent: "#50fa7b",
    accent2: "#ff79c6",
    accent3: "#8be9fd",
    positive: "#50fa7b",
    negative: "#ff5555",
    gradient: ["#bd93f9", "#ff79c6"],
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk",
    dark: true,
    background: "#0a0014",
    border: "#3b1d5e",
    title: "#00f0ff",
    text: "#f5e9ff",
    muted: "#a98fd0",
    accent: "#fcee0a",
    accent2: "#ff2a6d",
    accent3: "#05d9e8",
    positive: "#00ff9f",
    negative: "#ff2a6d",
    gradient: ["#00f0ff", "#ff2a6d"],
  },
  {
    id: "nord",
    name: "Nord",
    dark: true,
    background: "#2e3440",
    border: "#4c566a",
    title: "#88c0d0",
    text: "#eceff4",
    muted: "#8f9bb3",
    accent: "#a3be8c",
    accent2: "#b48ead",
    accent3: "#ebcb8b",
    positive: "#a3be8c",
    negative: "#bf616a",
    gradient: ["#88c0d0", "#b48ead"],
  },
  {
    id: "monokai",
    name: "Monokai",
    dark: true,
    background: "#272822",
    border: "#49483e",
    title: "#a6e22e",
    text: "#f8f8f2",
    muted: "#a6a28c",
    accent: "#fd971f",
    accent2: "#f92672",
    accent3: "#66d9ef",
    positive: "#a6e22e",
    negative: "#f92672",
    gradient: ["#a6e22e", "#66d9ef"],
  },
  {
    id: "solarized",
    name: "Solarized",
    dark: true,
    background: "#002b36",
    border: "#0b4654",
    title: "#b58900",
    text: "#93a1a1",
    muted: "#7a929a",
    accent: "#859900",
    accent2: "#d33682",
    accent3: "#2aa198",
    positive: "#859900",
    negative: "#dc322f",
    gradient: ["#b58900", "#2aa198"],
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    dark: true,
    background: "#1a1b26",
    border: "#292e42",
    title: "#7aa2f7",
    text: "#c0caf5",
    muted: "#6f7bb0",
    accent: "#9ece6a",
    accent2: "#bb9af7",
    accent3: "#7dcfff",
    positive: "#9ece6a",
    negative: "#f7768e",
    gradient: ["#7aa2f7", "#bb9af7"],
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    dark: true,
    background: "#1e1e2e",
    border: "#313244",
    title: "#cba6f7",
    text: "#cdd6f4",
    muted: "#8c90b0",
    accent: "#a6e3a1",
    accent2: "#f5c2e7",
    accent3: "#89dceb",
    positive: "#a6e3a1",
    negative: "#f38ba8",
    gradient: ["#cba6f7", "#89b4fa"],
  },
  {
    id: "rose-pine",
    name: "Rose Pine",
    dark: true,
    background: "#191724",
    border: "#26233a",
    title: "#ebbcba",
    text: "#e0def4",
    muted: "#9d99b8",
    accent: "#9ccfd8",
    accent2: "#c4a7e7",
    accent3: "#f6c177",
    positive: "#9ccfd8",
    negative: "#eb6f92",
    gradient: ["#ebbcba", "#c4a7e7"],
  },
  {
    id: "midnight",
    name: "Midnight",
    dark: true,
    background: "#0a1224",
    border: "#1e2d4a",
    title: "#7dd3fc",
    text: "#e2e8f0",
    muted: "#8597b3",
    accent: "#38bdf8",
    accent2: "#818cf8",
    accent3: "#2dd4bf",
    positive: "#34d399",
    negative: "#fb7185",
    gradient: ["#38bdf8", "#818cf8"],
  },
  {
    id: "matrix",
    name: "Matrix",
    dark: true,
    background: "#000000",
    border: "#0b4d0b",
    title: "#00ff41",
    text: "#b3ffb3",
    muted: "#57a85a",
    accent: "#00ff41",
    accent2: "#7dff9b",
    accent3: "#00cc33",
    positive: "#00ff41",
    negative: "#ff3b3b",
    gradient: ["#00ff41", "#008f11"],
  },
  {
    id: "neon",
    name: "Neon",
    dark: true,
    background: "#0b0b16",
    border: "#3b2a6b",
    title: "#ff5cf4",
    text: "#f4f0ff",
    muted: "#a89bd0",
    accent: "#00f5d4",
    accent2: "#7b61ff",
    accent3: "#ffd60a",
    positive: "#00f5d4",
    negative: "#ff4d6d",
    gradient: ["#ff5cf4", "#00f5d4"],
  },
  {
    id: "minimal",
    name: "Minimal",
    dark: false,
    background: "#fafafa",
    border: "#e4e4e7",
    title: "#18181b",
    text: "#3f3f46",
    muted: "#71717a",
    accent: "#2563eb",
    accent2: "#7c3aed",
    accent3: "#0891b2",
    positive: "#16a34a",
    negative: "#dc2626",
    gradient: ["#18181b", "#52525b"],
  },
  {
    id: "high-contrast",
    name: "High Contrast",
    dark: true,
    background: "#000000",
    border: "#ffffff",
    title: "#ffff00",
    text: "#ffffff",
    muted: "#d4d4d4",
    accent: "#00ffff",
    accent2: "#ff00ff",
    accent3: "#00ff00",
    positive: "#00ff00",
    negative: "#ff4444",
    gradient: ["#ffff00", "#00ffff"],
  },
];

export const THEME_ALIASES: Record<string, string> = {
  dark: "github-dark",
  light: "github-light",
  default: "github-dark",
  github: "github-dark",
  tokyonight: "tokyo-night",
  rosepine: "rose-pine",
  catppuccin: "catppuccin",
  contrast: "high-contrast",
};

export const THEME_IDS = THEMES.map((theme) => theme.id);
export const THEME_MAP: Record<string, Theme> = Object.fromEntries(
  THEMES.map((theme) => [theme.id, theme]),
);

export function resolveThemeId(input: string | undefined | null): string | null {
  if (!input) return "github-dark";
  const raw = input.trim().toLowerCase();
  const mapped = THEME_ALIASES[raw] ?? raw;
  return THEME_MAP[mapped] ? mapped : null;
}

export function getTheme(id: string): Theme {
  const resolved = resolveThemeId(id) ?? "github-dark";
  return THEME_MAP[resolved] ?? THEMES[0]!;
}

export interface ThemeOverrides {
  background?: string;
  title?: string;
  text?: string;
  border?: string;
}

/** Normalize "#rrggbb" / "rrggbb" to "#rrggbb"; returns null when invalid. */
export function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return null;
  return `#${raw.toLowerCase()}`;
}

export function resolveTheme(id: string, overrides: ThemeOverrides = {}): Theme {
  const base = getTheme(id);
  return {
    ...base,
    background: overrides.background ?? base.background,
    title: overrides.title ?? base.title,
    text: overrides.text ?? base.text,
    border: overrides.border ?? base.border,
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex) ?? "#000000";
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

/** Blend two hex colors. weight=0 returns a, weight=1 returns b. */
export function mixHex(a: string, b: string, weight: number): string {
  const w = Math.min(1, Math.max(0, weight));
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${toHex(ar + (br - ar) * w)}${toHex(ag + (bg - ag) * w)}${toHex(ab + (bb - ab) * w)}`;
}

/** rgba() string from hex + alpha. Safe because hex is normalized first. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.min(1, Math.max(0, alpha))})`;
}
