/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bauhaus: {
          background: '#FDFBF7',
          foreground: '#3D4A42',
          red: '#FFC4B3',
          blue: '#BFE3F5',
          yellow: '#FFE29A',
          muted: '#F1EEE6',
          matcha: '#A8D5BA',
          peach: '#FFC4B3',
          sky: '#BFE3F5',
          soft: '#F1EEE6',
          card: '#FFFFFF',
          ink: '#3D4A42',
        },
      },
      fontFamily: {
        sans: ['Nunito', 'Noto Sans JP', 'sans-serif'],
        jp: ['Zen Maru Gothic', 'Nunito', 'Noto Sans JP', 'sans-serif'],
      },
      boxShadow: {
        hard: '4px 4px 0 0 #3D4A42',
        'hard-lg': '8px 8px 0 0 #3D4A42',
      },
    },
  },
  plugins: [],
}
