import type { Config } from "tailwindcss";
import daisyui from "daisyui";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
        }
      },
      borderRadius: {
        lg: "0.5rem",
        md: "0.375rem",
        sm: "0.25rem"
      },
      boxShadow: {
        contest: "0 18px 50px rgba(2, 8, 23, 0.35)"
      }
    }
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        s30: {
          primary: "#0f766e",
          "primary-content": "#ffffff",
          secondary: "#334155",
          "secondary-content": "#ffffff",
          accent: "#f97316",
          "accent-content": "#111827",
          neutral: "#0f172a",
          "neutral-content": "#ffffff",
          "base-100": "#f8fafc",
          "base-200": "#eef4f5",
          "base-300": "#dbe5e7",
          "base-content": "#0f172a",
          info: "#0284c7",
          "info-content": "#ffffff",
          success: "#059669",
          "success-content": "#ffffff",
          warning: "#d97706",
          "warning-content": "#111827",
          error: "#dc2626",
          "error-content": "#ffffff"
        }
      }
    ],
    darkTheme: "s30"
  }
};

export default config;
