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

export const BrandContext = createContext<Brand>(emptyBrand)

export function useBrand(): Brand {
  return useContext(BrandContext)
}
