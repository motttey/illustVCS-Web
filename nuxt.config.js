const title = 'illustVCS – Version Control Systsem for Illustrations in the Browser'
const description = 'Draw in your browser, save revisions for each layer, and revisit earlier versions of your artwork. Export your illustration as a PSD or PNG file.'

export default defineNuxtConfig({
  compatibilityDate: '2026-01-24',

  app: {
    head: {
      title,
      htmlAttrs: { lang: 'ja' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: description },
        { name: 'application-name', content: 'illustVCS' },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'illustVCS' },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { name: 'twitter:card', content: 'summary' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description }
      ],
      link: [{ rel: 'icon', type: 'image/png', href: `${process.env.NUXT_APP_BASE_URL || '/'}favicon.png` }]
    }
  },

  css: ['bootstrap/dist/css/bootstrap.css'],

  modules: ['@bootstrap-vue-next/nuxt'],

  bootstrapVueNext: {
    composables: {
      all: true,
      // These two exports exist only in the shared composables entry point in 0.42.0.
      useScrollLock: false,
      useOrchestratorRegistry: false
    }
  },

  hooks: {
    // Remove once Nuxt migrates both builds to dev.sourcemap.css.
    // https://github.com/nuxt/nuxt/issues/37334
    'vite:extendConfig'(config) {
      const css = config.css?.devSourcemap
      if (css === undefined) return
      config.dev ??= {}
      config.dev.sourcemap ??= { css }
      delete config.css.devSourcemap
    }
  },

  vite: {
    optimizeDeps: {
      include: [
        'bootstrap-vue-next',
        '@vue/devtools-kit',
        'ag-psd',
        'crypto-js/sha256',
        'd3',
        'd3-dag',
        'pixi.js',
      ]
    }
  }
});
