/**
 * Turns a hotel's two brand colours (from Settings) into the full set of
 * theme tokens used by Tailwind/shadcn, for light and dark mode.
 *
 * Every hotel copy is themed from data, so nothing here is hotel-specific.
 */

type HSL = { h: number; s: number; l: number };

const HEX = /^#?([0-9a-f]{6})$/i;

export function hexToHsl(hex: string): HSL | null {
  const m = HEX.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** Relative luminance (WCAG) of an HSL colour. */
function luminance({ h, s, l }: HSL) {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(f(0)) + 0.7152 * lin(f(8)) + 0.0722 * lin(f(4));
}

const css = ({ h, s, l }: HSL) => `${h} ${s}% ${l}%`;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Picks near-white or near-black text, whichever reads better on `bg`. */
function onColor(bg: HSL, darkText: HSL): HSL {
  const white = { h: 0, s: 0, l: 100 };
  const lb = luminance(bg);
  const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return contrast(lb, 1) >= contrast(lb, luminance(darkText)) ? white : darkText;
}

export function buildThemeCss(primaryHex: string, accentHex: string): string | null {
  const p = hexToHsl(primaryHex);
  const a = hexToHsl(accentHex);
  if (!p || !a) return null;

  // Neutrals are tinted with the primary hue so the whole UI feels "on brand".
  const hue = p.h;
  const ink: HSL = { h: hue, s: clamp(p.s, 20, 45), l: 14 };

  const light = {
    background: { h: hue, s: 20, l: 99 },
    foreground: ink,
    card: { h: 0, s: 0, l: 100 },
    primary: p,
    accent: a,
    muted: { h: hue, s: 18, l: 95 },
    mutedFg: { h: hue, s: 12, l: 42 },
    border: { h: hue, s: 16, l: 89 },
  };

  // In dark mode the primary is lifted so buttons stay readable on a dark page.
  const darkPrimary: HSL = { h: p.h, s: clamp(p.s, 35, 80), l: clamp(Math.max(p.l, 62), 55, 72) };
  const dark = {
    background: { h: hue, s: 28, l: 7 },
    foreground: { h: hue, s: 10, l: 95 },
    card: { h: hue, s: 26, l: 10 },
    primary: darkPrimary,
    accent: a,
    muted: { h: hue, s: 22, l: 16 },
    mutedFg: { h: hue, s: 12, l: 66 },
    border: { h: hue, s: 20, l: 19 },
  };

  const block = (t: typeof light) => {
    const primaryFg = onColor(t.primary, ink);
    const accentFg = onColor(t.accent, ink);
    return `
    --background: ${css(t.background)};
    --foreground: ${css(t.foreground)};
    --card: ${css(t.card)};
    --card-foreground: ${css(t.foreground)};
    --popover: ${css(t.card)};
    --popover-foreground: ${css(t.foreground)};
    --primary: ${css(t.primary)};
    --primary-foreground: ${css(primaryFg)};
    --secondary: ${css(t.muted)};
    --secondary-foreground: ${css(t.foreground)};
    --muted: ${css(t.muted)};
    --muted-foreground: ${css(t.mutedFg)};
    --accent: ${css(t.accent)};
    --accent-foreground: ${css(accentFg)};
    --border: ${css(t.border)};
    --input: ${css(t.border)};
    --ring: ${css(t.primary)};
    --brand-primary: ${css(p)};
    --brand-primary-foreground: ${css(onColor(p, ink))};
    --gradient-luxury: linear-gradient(135deg, hsl(${css(p)}) 0%, hsl(${p.h} ${p.s}% ${clamp(p.l + 10, 0, 90)}%) 100%);
    --gradient-gold: linear-gradient(135deg, hsl(${css(a)}) 0%, hsl(${a.h} ${a.s}% ${clamp(a.l + 10, 0, 92)}%) 100%);
    --shadow-luxury: 0 18px 50px -18px hsl(${css(p)} / 0.35);
    --shadow-card: 0 1px 2px hsl(${hue} 30% 10% / 0.06), 0 8px 24px -12px hsl(${hue} 30% 10% / 0.18);`;
  };

  return `:root{${block(light)}\n}\n.dark{${block(dark)}\n}`;
}

const STYLE_ID = 'hotel-brand-theme';

export function applyBrand(primaryHex: string, accentHex: string) {
  const text = buildThemeCss(primaryHex, accentHex);
  if (!text) return;
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  if (el.textContent !== text) el.textContent = text;
}

export function applyFavicon(url: string | null) {
  if (!url) return;
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = url;
}
