import { createHash } from 'node:crypto'
import type { ObsConnection, ObsFit, ObsScenes } from '@verse-cast/shared'

/** Problème à expliquer à l'opérateur. */
export class ObsError extends Error {
  override name = 'ObsError'
}

class ObsRequestError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message)
  }
}

const TIMEOUT_MS = 6000
const NOT_FOUND = 600
const WRONG_PASSWORD = 4009

const sha256 = (text: string) => createHash('sha256').update(text).digest('base64')

type Request = <T = Record<string, unknown>>(type: string, data?: object) => Promise<T>

/** Ouvre une session obs-websocket 5, exécute `work`, puis referme. */
async function withObs<T>({ host, port, password }: ObsConnection, work: (request: Request) => Promise<T>): Promise<T> {
  const socket = new WebSocket(`ws://${host}:${port}`)
  const pending = new Map<string, { resolve: (data: unknown) => void; reject: (error: Error) => void }>()
  let nextId = 0
  let fail: (error: Error) => void = () => undefined
  const broken = new Promise<never>((_, reject) => {
    fail = reject
  })
  broken.catch(() => undefined)
  const timer = setTimeout(() => fail(new ObsError('OBS ne répond pas. Vérifiez son adresse et son serveur WebSocket (menu Outils).')), TIMEOUT_MS)

  const ready = new Promise<void>((resolve) => {
    socket.addEventListener('message', (event) => {
      const { op, d } = JSON.parse(String(event.data))
      if (op === 0) {
        const { challenge, salt } = d.authentication ?? {}
        const authentication = challenge ? sha256(sha256(password + salt) + challenge) : undefined
        socket.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, eventSubscriptions: 0, authentication } }))
      } else if (op === 2) resolve()
      else if (op === 7) {
        const waiting = pending.get(d.requestId)
        pending.delete(d.requestId)
        if (d.requestStatus.result) waiting?.resolve(d.responseData ?? {})
        else waiting?.reject(new ObsRequestError(d.requestStatus.code, d.requestStatus.comment ?? 'sans explication'))
      }
    })
  })
  socket.addEventListener('error', () => fail(new ObsError('Connexion à OBS impossible. Ouvrez OBS, puis Outils, Paramètres du serveur WebSocket, et activez-le.')))
  socket.addEventListener('close', (event) =>
    fail(new ObsError(event.code === WRONG_PASSWORD ? 'Mot de passe OBS incorrect.' : 'OBS a fermé la connexion.')),
  )
  const request: Request = (requestType, requestData = {}) =>
    new Promise((resolve, reject) => {
      const requestId = String((nextId += 1))
      pending.set(requestId, { resolve: resolve as (data: unknown) => void, reject })
      socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }))
    })

  try {
    await Promise.race([ready, broken])
    return await Promise.race([work(request), broken])
  } catch (error) {
    if (error instanceof ObsRequestError) throw new ObsError(`OBS a refusé cette action : ${error.message}`)
    throw error
  } finally {
    clearTimeout(timer)
    socket.close()
  }
}

const getCanvas = (request: Request) => request<{ baseWidth: number; baseHeight: number }>('GetVideoSettings')

export const listObsScenes = (connection: ObsConnection): Promise<ObsScenes> =>
  withObs(connection, async (request) => {
    const { scenes, currentProgramSceneName } = await request<{ scenes: Array<{ sceneName: string }>; currentProgramSceneName: string }>('GetSceneList')
    const { baseWidth, baseHeight } = await getCanvas(request)
    // OBS liste les scènes de bas en haut.
    return { scenes: scenes.map((scene) => scene.sceneName).reverse(), current: currentProgramSceneName, width: baseWidth, height: baseHeight }
  })

export interface ObsSource {
  scene: string
  name: string
  url: string
  width: number
  height: number
  fps: number
  fit: ObsFit
  locked: boolean
}

const BOUNDS: Record<ObsFit, string> = { contain: 'OBS_BOUNDS_SCALE_INNER', stretch: 'OBS_BOUNDS_STRETCH', none: 'OBS_BOUNDS_NONE' }

/** Crée la source Navigateur, ou met à jour son adresse sans toucher à la place choisie dans OBS. */
export const saveObsSource = (connection: ObsConnection, { scene, name, url, width, height, fps, fit, locked }: ObsSource): Promise<'created' | 'updated'> =>
  withObs(connection, async (request) => {
    const inputSettings = { url, width, height, fps_custom: true, fps, css: '', shutdown: false, restart_when_active: false }
    const { inputs } = await request<{ inputs: Array<{ inputName: string; inputKind: string }> }>('GetInputList')
    const existing = inputs.find((input) => input.inputName === name)
    if (existing && existing.inputKind !== 'browser_source') throw new ObsError(`OBS a déjà une source « ${name} » d’un autre type. Renommez-la dans OBS.`)

    let item: { sceneItemId: number }
    if (existing) {
      await request('SetInputSettings', { inputName: name, inputSettings, overlay: true })
      try {
        await request('GetSceneItemId', { sceneName: scene, sourceName: name })
        return 'updated'
      } catch (error) {
        if (!(error instanceof ObsRequestError) || error.code !== NOT_FOUND) throw error
      }
      item = await request('CreateSceneItem', { sceneName: scene, sourceName: name })
    } else {
      item = await request('CreateInput', { sceneName: scene, inputName: name, inputKind: 'browser_source', inputSettings })
    }
    const { baseWidth, baseHeight } = await getCanvas(request)
    await request('SetSceneItemTransform', {
      sceneName: scene,
      sceneItemId: item.sceneItemId,
      sceneItemTransform: { positionX: 0, positionY: 0, boundsType: BOUNDS[fit], boundsAlignment: 0, boundsWidth: baseWidth, boundsHeight: baseHeight },
    })
    if (locked) await request('SetSceneItemLocked', { sceneName: scene, sceneItemId: item.sceneItemId, sceneItemLocked: true })
    return existing ? 'updated' : 'created'
  })
