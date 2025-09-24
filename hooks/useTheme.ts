
import { useState, useEffect, useCallback } from 'react';

export type Theme = 'light' | 'dark';

// Esta función se define fuera del hook para ser usada en el estado inicial.
const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') {
    return 'light';
  }
  const storedTheme = localStorage.getItem('asclepio-theme');
  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  const toggleTheme = useCallback(() => {
    setTheme(prevTheme => {
      const newTheme = prevTheme === 'light' ? 'dark' : 'light';
      // Cuando el usuario cambia el tema, guardamos explícitamente su preferencia.
      localStorage.setItem('asclepio-theme', newTheme);
      return newTheme;
    });
  }, []);

  // Este efecto aplica el tema al DOM.
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Se eliminó el listener de cambios del sistema para que la selección manual
  // del usuario siempre tenga la prioridad y sea independiente.

  return { theme, toggleTheme };
}
