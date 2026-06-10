import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        espresso: "#2B1B12",
        dark:     "#160A02",
        crema:    "#E9DFD2",
        caramel:  "#C4933F",
        roast:    "#8A5230",
        sage:     "#5A7A4A",
        sand:     "#F7F3EE",
        muted:    "#9A8070",
      },
      fontFamily: { sans: ["Vazirmatn", "system-ui", "sans-serif"] },
      boxShadow: {
        card: "0 1px 4px rgba(43,27,18,0.08), 0 0 0 1px rgba(43,27,18,0.04)",
        "card-hover": "0 4px 16px rgba(43,27,18,0.12), 0 0 0 1px rgba(43,27,18,0.06)",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease",
        "slide-up": "slideUp 0.2s ease",
      },
      keyframes: {
        fadeIn:  { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        slideUp: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
export default config;
