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
      // Where public invitations live (example.com/<slug>); NUXT_PUBLIC_SITE_URL in .env
      siteUrl: 'http://localhost:3000',
      appName: 'Undangan Studio',
      // Midtrans Client Key (public, opens the payment popup); NUXT_PUBLIC_MIDTRANS_CLIENT_KEY in .env.
      midtransClientKey: '',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      meta: [{ name: 'description', content: 'Platform undangan pernikahan digital (placeholder).' }],
    },
  },

  typescript: {
    strict: true,
  },
});
