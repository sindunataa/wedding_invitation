import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },

  runtimeConfig: {
    public: {
      // Overridden by NUXT_PUBLIC_API_BASE in the repo root .env
      apiBase: 'http://localhost:3001/api/v1',
      appName: 'Undangan Studio',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'Undangan Studio',
      meta: [{ name: 'description', content: 'Platform undangan pernikahan digital (placeholder).' }],
    },
  },

  typescript: {
    strict: true,
  },
});
