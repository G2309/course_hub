import { createContext, useContext } from 'react'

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

const hexColor = /^#[0-9A-Fa-f]{6}$/

export function applyBrand(brand: Brand): void {
  const root = document.documentElement
  const tokens: Array<[string, string]> = [
    ['--brand-primary', brand.primaryColor],
    ['--brand-secondary', brand.secondaryColor],
    ['--brand-accent', brand.accentColor ?? '']
  ]
  for (const [token, value] of tokens) {
    if (hexColor.test(value)) root.style.setProperty(token, value)
  }
}

export const BrandContext = createContext<Brand>(emptyBrand)

export function useBrand(): Brand {
  return useContext(BrandContext)
}
