/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './biomeet/index.html',
    './biotools/index.html',
    './collaborators/index.html',
    './curriculum/index.html',
    './documents/index.html',
    './events/index.html',
    './register/index.html',
    './js/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#0f766e',
          emerald: '#10b981',
          cyan: '#06b6d4',
          dark: '#070e17',
          card: '#0f172a',
          maroon: '#800020'
        }
      }
    }
  },
  safelist: [
    'hidden',
    'flex',
    'inline-flex',
    'block',
    'grid',
    'opacity-0',
    'translate-y-2',
    'bg-teal-500',
    'text-slate-950',
    'bg-slate-900',
    'text-slate-300',
    'border-teal-400',
    'border-teal-500',
    'text-teal-400',
    'text-teal-300',
    'text-amber-400',
    'text-indigo-400',
    'text-rose-400',
    'text-emerald-400'
  ],
  plugins: []
};
