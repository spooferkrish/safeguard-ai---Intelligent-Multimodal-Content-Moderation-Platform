"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { setTheme } = useTheme();
  return (
    <div className="theme-controls">
      <button
        type="button"
        className="icon-button light-theme-control"
        aria-label="Switch to dark theme"
        title="Switch to dark theme"
        onClick={() => setTheme("dark")}
      >
        <Moon size={18} />
      </button>
      <button
        type="button"
        className="icon-button dark-theme-control"
        aria-label="Switch to light theme"
        title="Switch to light theme"
        onClick={() => setTheme("light")}
      >
        <Sun size={18} />
      </button>
    </div>
  );
}
