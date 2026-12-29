import { withMermaid } from 'vitepress-plugin-mermaid'

const repo = 'https://github.com/inspctionGF/verse-cast'

export default withMermaid({
  title: 'VerseCast NDI',
  description: 'Documentation de la régie et de la projection VerseCast NDI',
  lang: 'fr-FR',
  base: '/docs/',
  cleanUrls: false,
  lastUpdated: false,
  ignoreDeadLinks: [/^http:\/\/localhost:\d+/, /^http:\/\/127\.0\.0\.1/],
  themeConfig: {
    nav: [
      { text: 'Accueil', link: '/' },
      {
        text: 'Guide',
        items: [
          { text: 'Installation', link: '/installation' },
          { text: 'Configuration', link: '/configuration' },
          { text: 'Guide utilisateur', link: '/guide-utilisateur' },
          { text: 'FAQ', link: '/faq' },
          { text: 'Glossaire', link: '/glossaire' },
        ],
      },
      {
        text: 'Technique',
        items: [
          { text: 'Architecture', link: '/architecture' },
          { text: 'Base de données', link: '/base-de-donnees' },
          { text: 'API', link: '/api' },
          { text: 'Déploiement', link: '/deploiement' },
          { text: 'Dépannage', link: '/depannage' },
        ],
      },
      {
        text: 'Contribuer',
        items: [
          { text: 'CONTRIBUTING', link: `${repo}/blob/main/CONTRIBUTING.md` },
          { text: 'CHANGELOG', link: `${repo}/blob/main/CHANGELOG.md` },
          { text: 'SECURITY', link: `${repo}/blob/main/SECURITY.md` },
          { text: 'Questions ouvertes', link: '/QUESTIONS' },
          { text: 'Constats', link: '/CONSTATS' },
        ],
      },
      {
        text: 'Kreyòl ayisyen',
        items: [
          { text: 'Enstalasyon', link: '/INSTALLATION.ht' },
          { text: 'Gid OBS', link: '/OBS.ht' },
          { text: 'Script onboarding', link: '/ONBOARDING-SCRIPT.ht' },
        ],
      },
    ],
    sidebar: [
      {
        text: 'Découvrir',
        items: [
          { text: 'Accueil', link: '/' },
          { text: 'Installation', link: '/installation' },
          { text: 'Configuration', link: '/configuration' },
          { text: 'Guide utilisateur', link: '/guide-utilisateur' },
        ],
      },
      {
        text: 'Technique',
        items: [
          { text: 'Architecture', link: '/architecture' },
          { text: 'Base de données', link: '/base-de-donnees' },
          { text: 'API', link: '/api' },
          { text: 'Déploiement', link: '/deploiement' },
          { text: 'Dépannage', link: '/depannage' },
        ],
      },
      {
        text: 'Références',
        items: [
          { text: 'FAQ', link: '/faq' },
          { text: 'Glossaire', link: '/glossaire' },
          { text: 'Guide OBS (français)', link: '/OBS.fr' },
          { text: 'Checklist pilote', link: '/CHECKLIST-PILOTE.fr' },
          { text: 'Validation KWK', link: '/REFS-KWK-QA' },
        ],
      },
      {
        text: 'Kreyòl ayisyen',
        items: [
          { text: 'Enstalasyon', link: '/INSTALLATION.ht' },
          { text: 'Gid OBS', link: '/OBS.ht' },
          { text: 'Script onboarding', link: '/ONBOARDING-SCRIPT.ht' },
        ],
      },
      {
        text: 'Maintenance',
        items: [
          { text: 'Questions ouvertes', link: '/QUESTIONS' },
          { text: 'Constats', link: '/CONSTATS' },
          { text: 'Notes produit', link: '/LANDING-PAGE.fr' },
          { text: 'Notes site vitrine', link: '/SITE-WEB.fr' },
        ],
      },
    ],
    search: {
      provider: 'local',
    },
    socialLinks: [{ icon: 'github', link: repo }],
    outline: {
      level: [2, 3],
      label: 'Sur cette page',
    },
    docFooter: {
      prev: 'Page précédente',
      next: 'Page suivante',
    },
    returnToTopLabel: 'Retour en haut',
    sidebarMenuLabel: 'Menu',
    darkModeSwitchLabel: 'Apparence',
    lightModeSwitchTitle: 'Passer en thème clair',
    darkModeSwitchTitle: 'Passer en thème sombre',
    footer: {
      message: 'Documentation VerseCast NDI — générée à partir des fichiers Markdown de docs/.',
      copyright: '© 2026 Jean Kemy Morose. <a href="https://ndi.video/">NDI®</a> is a registered trademark of Vizrt NDI AB.',
    },
  },
  mermaid: {
    theme: 'default',
  },
})
