/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bauhaus: {
          background: '#F0F0F0',
          foreground: '#121212',
          red: '#D02020',
          blue: '#1040C0',
          yellow: '#F0C020',
          muted: '#E0E0E0',
        },
      },
      fontFamily: {
        sans: ['Outfit', 'Noto Sans JP', 'sans-serif'],
        jp: ['Outfit', 'Noto Sans JP', 'sans-serif'],
      },
      boxShadow: {
        hard: '4px 4px 0 0 #121212',
        'hard-lg': '8px 8px 0 0 #121212',
      },
    },
  },
  plugins: [],
}
