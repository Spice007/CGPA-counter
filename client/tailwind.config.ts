import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1f7a55',
          hover: '#186047',
        },
        secondary: '#7f96aa',
        accent: '#9c8d72',
        dark: {
          bg: '#101418',
          surface: '#161c22',
        }
      },
    },
  },
  plugins: [],
}
export default config