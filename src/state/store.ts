import { create } from 'zustand'

export type TimeOfDay = 'dusk' | 'night' | 'dawn'
export type Weather = 'light' | 'medium' | 'heavy' | 'stopped'
export type Quality = 'low' | 'medium' | 'high' | 'ultra'
export type CamView = 'cinematic' | 'front' | 'side45' | 'interior' | 'top' | 'walk'

export interface Settings {
  time: TimeOfDay
  weather: Weather
  rainAmount: number
  rainSpeed: number
  wetness: number
  fog: number
  interiorLight: number
  signLight: number
  bloom: number
  dof: boolean
  dofStrength: number
  exposure: number
  temperature: number
  saturation: number
  showCar: boolean
  showBike: boolean
  showProps: boolean
}

export const WEATHER_PRESETS: Record<Weather, Pick<Settings, 'rainAmount' | 'rainSpeed' | 'wetness' | 'fog'>> = {
  light: { rainAmount: 0.3, rainSpeed: 0.85, wetness: 0.7, fog: 0.35 },
  medium: { rainAmount: 0.65, rainSpeed: 1.0, wetness: 0.85, fog: 0.45 },
  heavy: { rainAmount: 1.0, rainSpeed: 1.15, wetness: 1.0, fog: 0.6 },
  stopped: { rainAmount: 0, rainSpeed: 1.0, wetness: 0.8, fog: 0.4 },
}

export const QUALITY_SPECS: Record<Quality, {
  dpr: number
  rain: number
  splash: number
  reflection: number
  reflectTaps: number
  shadows: number
  msaa: number
}> = {
  low: { dpr: 1, rain: 9000, splash: 900, reflection: 0.25, reflectTaps: 4, shadows: 0, msaa: 0 },
  medium: { dpr: 1, rain: 20000, splash: 2000, reflection: 0.4, reflectTaps: 6, shadows: 1024, msaa: 0 },
  high: { dpr: 1.5, rain: 38000, splash: 3800, reflection: 0.5, reflectTaps: 8, shadows: 2048, msaa: 4 },
  ultra: { dpr: 2, rain: 64000, splash: 6000, reflection: 0.7, reflectTaps: 12, shadows: 4096, msaa: 4 },
}

const defaults: Settings = {
  time: 'night',
  weather: 'heavy',
  ...WEATHER_PRESETS.heavy,
  interiorLight: 1,
  signLight: 1,
  bloom: 0.9,
  dof: false,
  dofStrength: 0.5,
  exposure: 1,
  temperature: 0,
  saturation: 1,
  showCar: true,
  showBike: true,
  showProps: true,
}

interface AppState {
  settings: Settings
  quality: Quality
  autoQuality: boolean
  view: CamView
  viewNonce: number
  uiHidden: boolean
  walkLocked: boolean
  fps: number
  set: (p: Partial<Settings>) => void
  setWeather: (w: Weather) => void
  setQuality: (q: Quality | 'auto') => void
  setAutoDetected: (q: Quality) => void
  setView: (v: CamView) => void
  toggleUi: () => void
  setWalkLocked: (b: boolean) => void
  setFps: (f: number) => void
  reset: () => void
}

export const useApp = create<AppState>((set, get) => ({
  settings: defaults,
  quality: 'high',
  autoQuality: true,
  view: 'cinematic',
  viewNonce: 0,
  uiHidden: false,
  walkLocked: false,
  fps: 0,
  set: (p) => set({ settings: { ...get().settings, ...p } }),
  setWeather: (w) => set({ settings: { ...get().settings, weather: w, ...WEATHER_PRESETS[w] } }),
  setQuality: (q) => (q === 'auto' ? set({ autoQuality: true }) : set({ quality: q, autoQuality: false })),
  setAutoDetected: (q) => get().autoQuality && set({ quality: q }),
  setView: (v) => set({ view: v, viewNonce: get().viewNonce + 1 }),
  toggleUi: () => set({ uiHidden: !get().uiHidden }),
  setWalkLocked: (b) => set({ walkLocked: b }),
  setFps: (f) => set({ fps: f }),
  reset: () => set({ settings: defaults }),
}))

/** Non-reactive read for per-frame use. */
export const settingsNow = () => useApp.getState().settings
