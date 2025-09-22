import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#000000",
        electric: "#00D4FF",
        azure: "#0099CC",
        midnight: "#001018",
      },
      borderRadius: {
        heavy: "24px",
      },
      boxShadow: {
        floating:
          "0 28px 100px rgba(0,212,255,0.16), 0 12px 30px rgba(0,0,0,0.55)",
        innerGlow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
      },
      backgroundImage: {
        cinema:
          "radial-gradient(1200px 800px at 20% -10%, rgba(0,212,255,0.28), transparent 70%), radial-gradient(1000px 800px at 120% 20%, rgba(0,132,255,0.20), transparent 70%), linear-gradient(180deg,#000 0%, #001018 45%, #000 100%)",
        "panel-cyan":
          "linear-gradient(180deg, rgba(0,212,255,0.18), rgba(0,212,255,0.06))",
        "panel-azure":
          "linear-gradient(180deg, rgba(0,153,204,0.18), rgba(0,153,204,0.06))",
      },
      dropShadow: {
        cyan: "0 0 14px rgba(0,212,255,0.6)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
