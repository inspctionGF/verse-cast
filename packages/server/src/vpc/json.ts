export type VpcValue = string | number | boolean | null | VpcValue[] | { [key: string]: VpcValue }

const isSpace = (code: number) => code === 32 || code === 9 || code === 10 || code === 13
const isIdent = (code: number) =>
  (code >= 48 && code <= 57) ||
  (code >= 65 && code <= 90) ||
  (code >= 97 && code <= 122) ||
  code === 95 ||
  code === 36

/**
 * Lit le JSON décontracté des archives .vpc : clés sans guillemets, retours à la ligne
 * littéraux dans les chaînes. Un JSON strict reste accepté.
 */
export function parseVpcJson(text: string): VpcValue {
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0
  const length = text.length

  const skipSpace = () => {
    while (index < length && isSpace(text.charCodeAt(index))) index += 1
  }

  const readString = (): string => {
    index += 1
    let start = index
    let result = ''
    while (index < length) {
      const code = text.charCodeAt(index)
      if (code === 34) {
        result += text.slice(start, index)
        index += 1
        return result
      }
      if (code === 92) {
        result += text.slice(start, index)
        index += 1
        if (index >= length) break
        const escape = text[index]!
        index += 1
        switch (escape) {
          case '"':
            result += '"'
            break
          case '\\':
            result += '\\'
            break
          case '/':
            result += '/'
            break
          case 'b':
            result += '\b'
            break
          case 'f':
            result += '\f'
            break
          case 'n':
            result += '\n'
            break
          case 'r':
            result += '\r'
            break
          case 't':
            result += '\t'
            break
          case 'u': {
            const hex = text.slice(index, index + 4)
            if (/^[0-9a-fA-F]{4}$/.test(hex)) {
              result += String.fromCharCode(Number.parseInt(hex, 16))
              index += 4
            } else {
              result += 'u'
            }
            break
          }
          default:
            result += escape
        }
        start = index
        continue
      }
      index += 1
    }
    throw new Error('Chaîne .vpc non terminée.')
  }

  const readNumber = (): number => {
    const start = index
    if (text[index] === '-') index += 1
    while (index < length) {
      const code = text.charCodeAt(index)
      if ((code >= 48 && code <= 57) || code === 46 || code === 101 || code === 69 || code === 43 || code === 45) {
        index += 1
      } else break
    }
    const value = Number(text.slice(start, index))
    if (Number.isNaN(value)) throw new Error(`Nombre .vpc invalide à la position ${start}.`)
    return value
  }

  const readValue = (): VpcValue => {
    skipSpace()
    if (index >= length) throw new Error('Fin de fichier .vpc inattendue.')
    const char = text[index]!
    if (char === '{') return readObject()
    if (char === '[') return readArray()
    if (char === '"') return readString()
    if (char === '-' || (char >= '0' && char <= '9')) return readNumber()
    const start = index
    while (index < length && isIdent(text.charCodeAt(index))) index += 1
    const word = text.slice(start, index)
    if (word === 'true') return true
    if (word === 'false') return false
    if (word === 'null') return null
    if (!word) throw new Error(`Valeur .vpc inattendue à la position ${index}.`)
    return word
  }

  const readObject = (): { [key: string]: VpcValue } => {
    index += 1
    const object: { [key: string]: VpcValue } = {}
    while (index < length) {
      skipSpace()
      if (text[index] === '}') {
        index += 1
        return object
      }
      let key: string
      if (text[index] === '"') key = readString()
      else {
        const start = index
        while (index < length && isIdent(text.charCodeAt(index))) index += 1
        key = text.slice(start, index)
        if (!key) throw new Error(`Clé .vpc invalide à la position ${start}.`)
      }
      skipSpace()
      if (text[index] !== ':') throw new Error(`« : » attendu après « ${key} ».`)
      index += 1
      object[key] = readValue()
      skipSpace()
      if (text[index] === ',') {
        index += 1
        skipSpace()
        if (text[index] === '}') {
          index += 1
          return object
        }
        continue
      }
      if (text[index] === '}') {
        index += 1
        return object
      }
      throw new Error(`Objet .vpc invalide après « ${key} ».`)
    }
    throw new Error('Objet .vpc non terminé.')
  }

  const readArray = (): VpcValue[] => {
    index += 1
    const array: VpcValue[] = []
    while (index < length) {
      skipSpace()
      if (text[index] === ']') {
        index += 1
        return array
      }
      array.push(readValue())
      skipSpace()
      if (text[index] === ',') {
        index += 1
        skipSpace()
        if (text[index] === ']') {
          index += 1
          return array
        }
        continue
      }
      if (text[index] === ']') {
        index += 1
        return array
      }
      throw new Error('Tableau .vpc invalide.')
    }
    throw new Error('Tableau .vpc non terminé.')
  }

  const result = readValue()
  skipSpace()
  if (index < length) throw new Error(`Contenu .vpc inattendu après la position ${index}.`)
  return result
}

export const asRecord = (value: VpcValue | undefined): Record<string, VpcValue> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : null

export const asArray = (value: VpcValue | undefined): VpcValue[] => (Array.isArray(value) ? value : [])

export const asString = (value: VpcValue | undefined): string | undefined =>
  typeof value === 'string' ? value : undefined

export const asNumber = (value: VpcValue | undefined): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined
