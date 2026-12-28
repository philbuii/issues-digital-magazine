import { Moon, Sun } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { toggleTheme } from '~/lib/theme'

/** Switches between light and dark. CSS picks the icon, so it is right before hydration. */
export function ThemeToggle() {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={toggleTheme}
      aria-label="Switch between light and dark"
      title="Switch between light and dark"
    >
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </Button>
  )
}
