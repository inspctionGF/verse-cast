import { uploadAsset } from './api'

const MAX_BYTES = 5 * 1024 * 1024

/** Envoie une image au serveur et renvoie son adresse. */
export async function uploadImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('Image trop volumineuse (maximum 5 Mo).')
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'))
    reader.readAsDataURL(file)
  })
  return (await uploadAsset(file.name, base64)).url
}
