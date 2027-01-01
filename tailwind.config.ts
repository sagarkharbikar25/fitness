import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#050706",
        glow: "#101A10",
        "card-from": "#0E1410",
        "card-to": "#151F16",
        accent: "#B7FF00",
        text: "#F4F7F2",
        text2: "#A4AEA5",
        "btn-text": "#101800",
        border: "rgba(255,255,255,0.09)",
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "Manrope", "system-ui", "sans-serif"],
      },
      borderRadius: {
        btn: "14px",
        card: "18px",
        bar: "28px",
        phone: "44px",
      },
    },
  },
  plugins: [],
};

export default config;
