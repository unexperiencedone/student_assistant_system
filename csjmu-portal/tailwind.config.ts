import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        surface: "#0b1326",
        "surface-variant": "#2d3449",
        "surface-container": "#171f33",
        "surface-container-high": "#222a3d",
        "surface-container-low": "#131b2e",
        "surface-container-lowest": "#060e20",
        "on-surface": "#dae2fd",
        "on-surface-variant": "#ccc3d8",
        primary: "#d2bbff",
        "primary-container": "#7c3aed",
        secondary: "#ffb2b7",
        tertiary: "#adc6ff",
        error: "#ffb4ab",
        "on-error": "#690005",
        background: "#0b1326",
      },
      fontFamily: {
        "body-md": ["Plus Jakarta Sans", "sans-serif"],
        "label-md": ["Inter", "sans-serif"],
        "headline-lg": ["Plus Jakarta Sans", "sans-serif"],
        "headline-xl": ["Plus Jakarta Sans", "sans-serif"],
        "headline-xl-mobile": ["Plus Jakarta Sans", "sans-serif"],
        "body-lg": ["Plus Jakarta Sans", "sans-serif"],
        "display-lg": ["Plus Jakarta Sans", "sans-serif"],
        "label-sm": ["Inter", "sans-serif"],
      },
      fontSize: {
        "body-md": ["16px", { lineHeight: "1.5", fontWeight: "400" }],
        "label-md": ["14px", { lineHeight: "1.4", letterSpacing: "0.01em", fontWeight: "500" }],
        "headline-lg": ["24px", { lineHeight: "1.3", fontWeight: "600" }],
        "headline-xl-mobile": ["24px", { lineHeight: "1.2", fontWeight: "700" }],
        "body-lg": ["18px", { lineHeight: "1.6", fontWeight: "400" }],
        "label-sm": ["12px", { lineHeight: "1.2", letterSpacing: "0.05em", fontWeight: "600" }],
        "headline-xl": ["32px", { lineHeight: "1.2", letterSpacing: "-0.01em", fontWeight: "700" }],
        "display-lg": ["48px", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "800" }],
      },
      borderRadius: {
        full: "9999px",
      },
    },
  },
  plugins: [],
};

export default config;
