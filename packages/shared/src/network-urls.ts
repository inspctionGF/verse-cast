import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
} from './ports.js'
import {
  buildStageMonitorUrl,
  buildStageOutputUrl,
  createDefaultStageRegistry,
  type StageConfig,
  type StageNetworkEndpoints,
} from './stage-types.js'

export interface VerseCastNetworkEndpoints {
  controlUrl: string
  outputUrl: string
  outputTransparentUrl: string
  monitorUrl: string
  companionUrl: string
  apiUrl: string
  stages: StageNetworkEndpoints[]
}

export function buildStageNetworkEndpoints(
  base: VerseCastNetworkEndpointsBase,
  stages: StageConfig[],
): StageNetworkEndpoints[] {
  return stages.map((stage) => ({
    id: stage.id,
    name: stage.name,
    outputUrl: buildStageOutputUrl(base.outputUrl, stage.id, false),
    outputTransparentUrl: buildStageOutputUrl(
      base.outputUrl,
      stage.id,
      stage.output.transparent,
    ),
    monitorUrl: buildStageMonitorUrl(base.monitorUrl, stage.id),
  }))
}

export interface VerseCastNetworkEndpointsBase {
  controlUrl: string
  outputUrl: string
  outputTransparentUrl: string
  monitorUrl: string
  companionUrl: string
  apiUrl: string
}

/** Construit les URLs publiques selon le mode unifié (prod) ou multi-ports (dev). */
export function buildVerseCastNetworkEndpoints(
  host: string,
  options: {
    unified: boolean
    apiPort?: number
    stages?: StageConfig[]
  },
): VerseCastNetworkEndpoints {
  const apiPort = options.apiPort ?? VERSE_CAST_API_PORT
  const stageList = options.stages ?? createDefaultStageRegistry().stages

  let base: VerseCastNetworkEndpointsBase

  if (options.unified) {
    const root = `http://${host}:${apiPort}`
    base = {
      controlUrl: `${root}/`,
      outputUrl: `${root}/output/`,
      outputTransparentUrl: `${root}/output/?transparent=1`,
      monitorUrl: `${root}/monitor?stage=main`,
      companionUrl: `${root}/companion`,
      apiUrl: `${root}/api`,
    }
  } else {
    base = {
      controlUrl: `http://${host}:${VERSE_CAST_CONTROL_PORT}/`,
      outputUrl: `http://${host}:${VERSE_CAST_RENDERER_PORT}/output/`,
      outputTransparentUrl: `http://${host}:${VERSE_CAST_RENDERER_PORT}/output/?transparent=1`,
      monitorUrl: `http://${host}:${VERSE_CAST_CONTROL_PORT}/monitor?stage=main`,
      companionUrl: `http://${host}:${VERSE_CAST_CONTROL_PORT}/companion`,
      apiUrl: `http://${host}:${apiPort}/api`,
    }
  }

  return {
    ...base,
    stages: buildStageNetworkEndpoints(base, stageList),
  }
}
