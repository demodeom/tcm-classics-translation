const baseURL = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  css: ['~/assets/css/main.css'],
  watch: ['../content', /^\.\.\/content\/books\/.*\.json$/],
  app: {
    baseURL,
    head: {
      htmlAttrs: { lang: 'zh-Hans' },
      titleTemplate: '%s · 典籍译馆',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: `${baseURL.replace(/\/?$/, '/') }favicon.svg` }],
    },
  },
})
