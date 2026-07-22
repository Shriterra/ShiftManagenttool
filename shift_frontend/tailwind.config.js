/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // IBM Color Palette
        'ibm-blue': {
          DEFAULT: '#0f62fe',
          50: '#edf5ff',
          60: '#0f62fe',
          70: '#0043ce',
          80: '#002d9c',
          90: '#001d6c',
        },
        'ibm-gray': {
          10: '#f4f4f4',
          20: '#e0e0e0',
          30: '#c6c6c6',
          40: '#a8a8a8',
          50: '#8d8d8d',
          60: '#6f6f6f',
          70: '#525252',
          80: '#393939',
          90: '#262626',
          100: '#161616',
        },
        'ibm-cool-gray': {
          10: '#f2f4f8',
          20: '#dde1e6',
          30: '#c1c7cd',
          50: '#878d96',
          70: '#4d5358',
          90: '#21272a',
          100: '#121619',
        },
        'ibm-cyan': '#1192e8',
        'ibm-teal': '#009d9a',
        'ibm-green': '#24a148',
        'ibm-purple': '#8a3ffc',
        'ibm-magenta': '#ee5396',
        'ibm-red': '#da1e28',
        'ibm-orange': '#ff832b',
      },
      backgroundImage: {
        'ibm-gradient': 'linear-gradient(135deg, #0f62fe, #8a3ffc)',
        'ibm-dark': 'linear-gradient(to bottom, #161616, #262626)',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
}

// Made with Bob
