import { uploadMediaFile } from './api'

const MAX_BYTES = 300 * 1024 * 1024

/** Copie une image ou une vidéo dans la médiathèque et renvoie son adresse. */
export async function uploadMedia(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('Fichier trop volumineux (maximum 300 Mo).')
  return (await uploadMediaFile(file)).url
}
