import { createContext, useContext } from 'react'
import { derivePaletteTokens, tokenCssVars } from './palette'

export type Brand = {
  name: string
  tagline: string
  logoUrl: string
  supportEmail: string
  certificateTitle: string
  certificateIssuer: string
  primaryColor: string
  secondaryColor: string
  accentColor?: string
}

export const emptyBrand: Brand = {
  name: '',
  tagline: '',
  logoUrl: '',
  supportEmail: '',
  certificateTitle: '',
  certificateIssuer: '',
  primaryColor: '',
  secondaryColor: ''
}

export function applyBrand(brand: Brand): void {
  const root = document.documentElement
  for (const [token, value] of Object.entries(tokenCssVars(derivePaletteTokens(brand)))) {
    root.style.setProperty(token, value)
  }
}

export const BrandContext = createContext<Brand>(emptyBrand)

export function useBrand(): Brand {
  return useContext(BrandContext)
}
