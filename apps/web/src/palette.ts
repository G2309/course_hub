import type { Brand } from './brand'

export interface PaletteTokens {
  primary: string
  primaryHover: string
  secondary: string
  accent: string
  brandText: string
  gold: string
  goldText: string
  goldSurface: string
  surfaceHover: string
  surfaceAccent: string
  cardAccent: string
  focus: string
}

export const hexColor = /^#[0-9A-Fa-f]{6}$/

export const defaultTokens: PaletteTokens = {
  primary: '#0B345A',
  primaryHover: '#072440',
  secondary: '#17A59C',
  accent: '#2CA563',
  brandText: '#0E7C75',
  gold: '#C8960C',
  goldText: '#866206',
  goldSurface: '#F6EBCB',
  surfaceHover: '#EEF3F7',
  surfaceAccent: '#E8F5EE',
  cardAccent: '#2CA563',
  focus: '#0B345A'
}

export const tokenToCssVar: Record<keyof PaletteTokens, string> = {
  primary: '--brand-primary',
  primaryHover: '--brand-primary-hover',
  secondary: '--brand-secondary',
  accent: '--brand-accent',
  brandText: '--brand-text',
  gold: '--brand-gold',
  goldText: '--gold-text',
  goldSurface: '--gold-surface',
  surfaceHover: '--surface-hover',
  surfaceAccent: '--surface-accent',
  cardAccent: '--card-accent',
  focus: '--focus'
}

export function shade(hex: string, factor: number): string {
  const value = parseInt(hex.slice(1), 16)
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255]
  return '#' + channels.map((channel) => Math.round(channel * factor).toString(16).padStart(2, '0').toUpperCase()).join('')
}

// Deriva los 12 tokens de la paleta desde la marca; los colores inválidos o vacíos caen al valor Vitaris por omisión.
// derivePaletteTokens({ ...emptyBrand, primaryColor: '#0B345A', secondaryColor: '#17A59C', accentColor: '#2CA563' }) -> { primary: '#0B345A', primaryHover: '#082744', secondary: '#17A59C', accent: '#2CA563', brandText: '#10736D', gold: '#C8960C', goldText: '#866206', goldSurface: '#F6EBCB', surfaceHover: '#EEF3F7', surfaceAccent: '#E8F5EE', cardAccent: '#2CA563', focus: '#0B345A' }
// derivePaletteTokens(emptyBrand) -> defaultTokens completo
// derivePaletteTokens({ ...emptyBrand, primaryColor: 'red', accentColor: '#abcdef' }) -> primary '#0B345A', accent '#ABCDEF' (se normaliza a mayúsculas), focus '#0B345A'
// Casos borde: '#fff', 'javascript:...' y null se ignoran; primaryHover = shade(primary, 0.75) y brandText = shade(secondary, 0.7); los tokens fijos (gold, superficies) no dependen de la marca.
// Reutiliza hexColor, defaultTokens, shade y el tipo Brand de brand.ts; applyBrand consume el resultado.
export function derivePaletteTokens(_brand: Brand): PaletteTokens {
  throw new Error("TODO")
}

// Convierte los tokens en el mapa de variables CSS que applyBrand escribe en document.documentElement.style.
// tokenCssVars(defaultTokens) -> { '--brand-primary': '#0B345A', '--brand-primary-hover': '#072440', '--brand-secondary': '#17A59C', '--brand-accent': '#2CA563', '--brand-text': '#0E7C75', '--brand-gold': '#C8960C', '--gold-text': '#866206', '--gold-surface': '#F6EBCB', '--surface-hover': '#EEF3F7', '--surface-accent': '#E8F5EE', '--card-accent': '#2CA563', '--focus': '#0B345A' }
// tokenCssVars({ ...defaultTokens, accent: '' }) -> el mismo mapa sin '--brand-accent'
// tokenCssVars({ ...defaultTokens, primary: 'rojo' }) -> el mismo mapa sin '--brand-primary', porque solo se emiten valores que cumplen hexColor
// Reutiliza tokenToCssVar, hexColor y PaletteTokens; no escribas en el DOM aquí, eso lo hace applyBrand en brand.ts.
export function tokenCssVars(_tokens: PaletteTokens): Record<string, string> {
  throw new Error("TODO")
}
