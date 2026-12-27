import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const STORAGE_KEY = 'rsbi.theme'
const ThemeContext = createContext(null)

// The theme lives on <html data-theme>: index.html sets it before the first paint, and every
// color is a CSS variable (index.css), so switching repaints everything without re-rendering.
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => document.documentElement.dataset.theme)

  const setTheme = useCallback((next) => {
    document.documentElement.dataset.theme = next
    localStorage.setItem(STORAGE_KEY, next)
    setThemeState(next)
  }, [])

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>')
  return context
}
