// Drone yang bisa dipilih. Kuncinya banyaknya payload yang bisa dibawa; yang ketiga hanya menyimpan bedanya dari drone.json.
import DUA from '../drone.json' with { type: 'json' }
import BEDA from './drone3.json' with { type: 'json' }
export const gabung = (a, b) => { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] ? gabung(a[k], b[k]) : b[k]; return a }
export const DRONE = { 2: DUA, 3: gabung(structuredClone(DUA), BEDA) }
