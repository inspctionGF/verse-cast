/** Contenu « À propos » partagé entre l'interface web et VerseCast Desktop. */

export const VERSECAST_APP_NAME = 'VerseCast NDI'

export const VERSECAST_COPYRIGHT = '© 2026 Jean Kemy Morose'

export const VERSECAST_LICENSE_LABEL = 'GNU GPL version 3'

export const VERSECAST_REPO_URL = 'https://github.com/inspctionGF/verse-cast'

export const VERSECAST_LICENSE_URL = `${VERSECAST_REPO_URL}/blob/main/LICENSE`

export const NDI_URL = 'https://ndi.video/'

/** Mention exigée par la licence du SDK NDI, à garder mot pour mot. */
export const NDI_TRADEMARK = 'NDI® is a registered trademark of Vizrt NDI AB'

export const VERSECAST_RELEASES_URL = `${VERSECAST_REPO_URL}/releases`

export const VERSECAST_OVERVIEW =
  'VerseCast NDI est une plateforme locale de projection de versets bibliques en 1080p, conçue pour les églises haïtiennes et francophones. Elle diffuse les versets en temps réel vers OBS, NDI et les écrans de scène, sans dépendance Internet pendant le culte.'

export const VERSECAST_KEY_FEATURES = [
  'Recherche full-text et navigation livre / chapitre / verset',
  'Traductions LSG, KJV et KWK (créole haïtien complet)',
  'Mode bilingue, file d\'attente (40 versets et chants), agendas et historique (50)',
  'Thèmes visuels et éditeur personnalisé (fond, dégradé, filigrane)',
  'Panneau opérateur web, moniteur pasteur et sortie overlay OBS/NDI',
  'Application bureau Windows avec installateur NSIS',
  'Fonctionnement 100 % hors ligne après installation',
] as const

export const VERSECAST_CREDITS = [
  {
    role: 'Développement',
    name: 'Jean Kemy Morose',
    detail: 'Conception, développement et maintenance de VerseCast NDI.',
  },
  {
    role: 'Textes bibliques',
    name: 'LSG, KJV, KWK',
    detail: 'Traductions soumises aux droits respectifs de leurs éditeurs et diffuseurs.',
  },
  {
    role: 'Composants open source',
    name: 'React, Electron, Fastify, SQLite…',
    detail: 'Voir package.json et package-lock.json pour la liste complète des dépendances.',
  },
  {
    role: 'Licence logicielle',
    name: VERSECAST_LICENSE_LABEL,
    detail: 'Logiciel libre, fourni sans garantie. Vous pouvez le partager et le modifier selon cette licence. Une exception permet de le livrer avec la bibliothèque NDI.',
  },
] as const

export const VERSECAST_SUPPORT = {
  intro:
    'Pour l\'installation, la configuration OBS/NDI ou le dépannage réseau, consultez la documentation incluse ou contactez Jean Kemy Morose.',
  channels: [
    {
      label: 'Documentation sur GitHub',
      value: 'Guide et dépôt',
      href: `${VERSECAST_REPO_URL}/tree/main/docs`,
    },
    {
      label: 'Dépôt GitHub',
      value: 'inspctionGF/verse-cast',
      href: VERSECAST_REPO_URL,
    },
    {
      label: 'Signaler un problème',
      value: 'Issues GitHub',
      href: `${VERSECAST_REPO_URL}/issues`,
    },
    {
      label: 'Assistance',
      value: 'Jean Kemy Morose',
      href: null,
    },
  ],
} as const
