import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        space: {
          950: "#070709",
          900: "#0C0C0F",
          800: "#141418",
        },
        accent: {
          cyan: "#38BDF8",
          amber: "#C8BEB0",
        },
      },
    },
  },
  plugins: [],
};

export default config;
