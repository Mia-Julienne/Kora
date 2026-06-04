import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        primary: 'var(--primary)',
        secondary: 'var(--secondary)',
        tertiary: 'var(--tertiary)',
        border: 'var(--border)',
        muted: 'var(--muted)',
      },
      boxShadow: {
        panel: '0 18px 45px -28px rgba(15, 30, 68, 0.28)',
      },
    },
  },
  plugins: [],
};

export default config;
