import { createContext, useContext } from 'react'

export type Theme = 'dark' | 'light'

// Dark by default: every libtors surface was drawn for black before light existed.
const ThemeContext = createContext<Theme>('dark')

export const ThemeProvider = ThemeContext.Provider

export const useTheme = () => useContext(ThemeContext)
