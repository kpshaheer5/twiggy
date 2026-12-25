import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        saffron: {
          DEFAULT: "#FC8019",
          hover: "#E06B0A",
          wash: "#FFF3E8",
        },
        porcelain: "#F8F7F4",
        sand: "#E6E2DC",
        ink: "#1F2421",
        slate: {
          muted: "#5F6662",
        },
        basil: "#1B873F",
        lotus: "#0F766E",
        yolk: "#B45309",
        crimson: "#C62828",
        turmeric: "#D97706",
        mist: "#F1F3F5",
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        card: "16px",
        dish: "12px",
      },
    },
  },
  plugins: [],
};

export default config;
