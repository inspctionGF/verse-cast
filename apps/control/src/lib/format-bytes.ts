/** Taille lisible : « 850 Ko », « 12 Mo », « 1,4 Go ». */
export function formatBytes(bytes: number): string {
  const [value, unit] = bytes >= 1024 ** 3 ? [bytes / 1024 ** 3, 'Go'] : bytes >= 1024 ** 2 ? [bytes / 1024 ** 2, 'Mo'] : [bytes / 1024, 'Ko']
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: value < 10 && unit !== 'Ko' ? 1 : 0 })} ${unit}`
}
