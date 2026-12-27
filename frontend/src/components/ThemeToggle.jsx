import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../theme/ThemeContext'
import { Segmented } from './Segmented'

const THEMES = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
]

export function ThemeToggle({ className }) {
  const { theme, setTheme } = useTheme()
  return <Segmented label="Theme" options={THEMES} value={theme} onChange={setTheme} className={className} />
}
