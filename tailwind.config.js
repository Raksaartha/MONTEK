/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          600: "#2c5282",
          700: "#1e3a5f",
          800: "#152a45",
          900: "#0f172a",
        },
      },
    },
  },
  plugins: [],
};
