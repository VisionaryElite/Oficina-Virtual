import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#141414",
        card: "#121212",
        mist: "#f3f4f6",
        gold: "#c6a15b",
        banner: "#e7f6ee",
        pine: "#146c43",
        path: "#4c8dff",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "Avenir Next", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 16px 40px rgba(0,0,0,0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
