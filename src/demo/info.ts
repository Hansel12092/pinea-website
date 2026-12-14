import type { Lead } from './leads'
import { num } from './types'
import type { Look, ShapeInfo } from './types'

/** Dimensions shared by each shape's geometry and the camera's framing. Metres. */
const IN = 0.0254

export const LAMP = {
  nottaH: 0.58,
  benL: 0.61,
  benR: 0.0175,
  benCap: 0.09,
  edieR: 0.0635,
  edieCap: 0.27,
  edieCollar: 0.012,
  edieCup: 0.085,
}
export const EDIE_H = LAMP.edieCap + LAMP.edieCollar + LAMP.edieCup

export const TABLE = { width: 1.0, height: 0.76, top: 0.035, inset: 0.1 }
export const tableLength = (look: Look) => num(look, 'length', 2.13)

export const TOTE = { wTop: 15 * IN, wBot: 12 * IN, h: 10 * IN, d: 4 * IN, apex: 0.27 }

export const BOOT = { heel: 0.04, xHeel: -0.075, xToe: 0.235, shaftX: -0.035, shaftBottom: 0.09, shaftTop: 0.37 }
export const BOOT_OFFSET = -(BOOT.xHeel + BOOT.xToe) / 2

export const EYEWEAR = { fw: 0.142, fh: 0.054, depth: 0.0085, temple: 0.15, lift: 0.031 }

export function shapeInfo(lead: Pick<Lead, 'shape' | 'model'>, look: Look): ShapeInfo {
  switch (lead.shape) {
    case 'lamp':
      if (lead.model === 'bennington')
        return { size: [0.04, LAMP.benL + LAMP.benCap, 0.04], focus: [0, LAMP.benL + 0.02, 0], focusAz: 25, ground: false }
      if (lead.model === 'edie')
        return {
          size: [LAMP.edieR * 2, EDIE_H, LAMP.edieR * 2],
          focus: [0, LAMP.edieCap + 0.02, 0],
          focusAz: 30,
          ground: false,
        }
      return { size: [0.065, LAMP.nottaH, 0.065], focus: [0, 0.07, 0], focusAz: 20, ground: false }
    case 'table': {
      const L = tableLength(look)
      return {
        size: [L, TABLE.height, TABLE.width],
        focus: [L / 2 - TABLE.inset, 0.42, TABLE.width / 2 - TABLE.inset],
        focusAz: 38,
        ground: true,
        zoom: 1.35,
      }
    }
    case 'tote':
      return { size: [TOTE.wTop, TOTE.h + TOTE.apex, TOTE.d], focus: [TOTE.wTop / 2 - 0.02, TOTE.h - 0.01, 0], focusAz: 30, ground: true }
    case 'boot':
      return {
        size: [BOOT.xToe - BOOT.xHeel, BOOT.shaftTop, 0.11],
        focus: [BOOT.shaftX + BOOT_OFFSET, BOOT.shaftTop - 0.05, 0],
        focusAz: 18,
        ground: true,
      }
    case 'eyewear':
      return {
        size: [EYEWEAR.fw, EYEWEAR.fh + 0.01, EYEWEAR.temple],
        focus: [EYEWEAR.fw / 2 - 0.004, EYEWEAR.lift + 0.01, -0.01],
        focusAz: 58,
        ground: true,
      }
  }
}
