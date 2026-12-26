/** Le même exécutable sert à la régie et, relancé par elle, à chaque sortie NDI. */
if (process.env.VERSE_CAST_NDI_HOST) {
  await import('./ndi/host.js')
} else {
  await import('./main.js')
}

export {}
