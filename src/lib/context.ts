import { createContext, useContext } from 'react'
import { emptyCompany } from './types'
import type { Company } from './types'

export interface AppState {
  company: Company
  companyReady: boolean
  saveCompany: (company: Company) => Promise<void>
}

export const AppContext = createContext<AppState>({
  company: emptyCompany,
  companyReady: false,
  saveCompany: async () => {},
})

export function useApp(): AppState {
  return useContext(AppContext)
}
