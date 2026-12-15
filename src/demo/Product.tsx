import type { Look, ShapeKind } from './types'
import { Lamp } from './shapes/Lamp'
import { Table } from './shapes/Table'
import { Tote } from './shapes/Tote'
import { Boot } from './shapes/Boot'
import { BootScan } from './shapes/BootScan'
import { Eyewear } from './shapes/Eyewear'

/** The procedural product for a shape kind, in the given look. */
export function Product({ shape, model, look }: { shape: ShapeKind; model?: string; look: Look }) {
  const props = { look, model: model ?? '' }
  switch (shape) {
    case 'lamp':
      return <Lamp {...props} />
    case 'table':
      return <Table {...props} />
    case 'tote':
      return <Tote {...props} />
    case 'boot':
      return model === 'gambler-scan' ? <BootScan /> : <Boot {...props} />
    case 'eyewear':
      return <Eyewear {...props} />
  }
}
