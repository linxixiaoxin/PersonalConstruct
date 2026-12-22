import { tuning } from './interior'
export const preset = 'circle.37.preset'
export function readPreset() {
  try {
    const data = localStorage.getItem(preset)
    if (data) return { ...tuning(JSON.parse(data)), seed: 0 }
  } catch {}
  return undefined
}
