import { LEADS } from '../demo/leads'
import type { Option } from '../demo/leads'
import type { ShapeKind } from '../demo/types'

/**
 * The showroom: unbranded concept studies. Shapes and finishes reuse the
 * per-lead demos, but no brand or product name appears here, because these
 * brands are not clients.
 */
export type Item = {
  id: string
  name: string
  category: string
  blurb: string
  closeUp: string
  shape: ShapeKind
  model?: string
  colours: { label: string; options: Option[] }
  finish?: { label: string; options: Option[] }
}

function from(slug: string) {
  const lead = LEADS.find((l) => l.slug === slug)
  if (!lead) throw new Error(`No lead ${slug}`)
  return {
    shape: lead.shape,
    model: lead.model,
    colours: { label: lead.colours.label, options: lead.colours.options.map(({ url: _url, ...o }) => o) },
    finish: lead.finish && { label: lead.finish.label, options: lead.finish.options.map(({ url: _url, ...o }) => o) },
  }
}

const tote = from('milestone-fushime')

export const ITEMS: Item[] = [
  {
    id: 'turned-pendant',
    name: 'Turned wood pendant',
    category: 'Lighting',
    blurb: 'Hand-turned grooves over a glowing ribbed base. Four hardwoods, one model.',
    closeUp: 'Grain and pores follow every groove of the turning.',
    ...from('propellor-notta'),
  },
  {
    id: 'dining-table',
    name: 'Turned-leg dining table',
    category: 'Furniture',
    blurb: 'Three oak finishes and three lengths. The table resizes as you pick.',
    closeUp: 'Bobbin-turned legs, close enough to count the beads.',
    ...from('acre-made-winslow'),
  },
  {
    id: 'leather-tote',
    name: 'Leather tote',
    category: 'Bags',
    blurb: 'Pebbled body, smooth vegetable-tanned trim and knotted handles.',
    closeUp: 'Pebble grain, raised trim and pressed stitching.',
    ...tote,
    colours: {
      label: 'Leather',
      options: [
        ...tote.colours.options,
        { id: 'cognac', name: 'Cognac', swatch: '#7a4f30', look: { body: '#6e4529', trim: '#e6c7a1' } },
      ],
    },
  },
  {
    id: 'western-boot',
    name: 'Western boot',
    category: 'Footwear',
    blurb: 'Built from public product photos: the real embroidery, card-suit inlays and stitching. A concept study, not a client project.',
    closeUp: 'The stitching and the distressed grey collar, straight from the photos.',
    ...from('alberta-boot-gambler'),
  },
  {
    id: 'wood-metal-pendant',
    name: 'Wood and metal pendant',
    category: 'Lighting',
    blurb: 'Four woods against eight metal finishes: 32 combinations from one model.',
    closeUp: 'Brushed metal end cap above glowing LED slots.',
    ...from('hollis-morris-bennington'),
  },
  {
    id: 'glass-pendant',
    name: 'Glass pendant',
    category: 'Lighting',
    blurb: 'Glossy or sandblasted glass, in vintage or blackened brass.',
    closeUp: 'Reflections slide across the black glass as it turns.',
    ...from('lightmaker-edie'),
  },
]
