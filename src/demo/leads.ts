import type { Look, ShapeKind } from './types'

/**
 * One entry per lead. Facts, options and links come from each brand's own
 * product page; colours are sampled from their product photos. Each lead's
 * demo lives at /demo/?for=<slug>.
 */
export type Option = {
  id: string
  name: string
  swatch: string
  look: Look
  /** Overrides the lead's product link, for products sold one page per colour. */
  url?: string
}

export type Copy = { eyebrow: string; heading: string; body: string }

export type Lead = {
  slug: string
  brand: string
  place: string
  product: string
  price?: string
  domain: string
  platform: string
  url: string
  shape: ShapeKind
  model?: string
  colours: { label: string; heading: string; body: string; options: Option[] }
  finish?: { label: string; options: Option[] }
  facts: { value: string; label: string }[]
  story: Copy
  detail: Copy
}

const WOOD = { notta: { ash: '#cdb48e', walnut: '#5e3d29', maple: '#dcc39a', oak: '#bf9a6c' } }

const METAL = (metal: string, metalRough: number, metalness = 1): Look => ({ metal, metalRough, metalness })

export const LEADS: Lead[] = [
  {
    slug: 'propellor-notta',
    brand: 'Propellor',
    place: 'Granville Island, Vancouver',
    product: 'Notta',
    domain: 'propellor.ca',
    platform: 'Squarespace',
    url: 'https://propellor.ca/unique-lighting/sculptural-wood-light/notta-collection',
    shape: 'lamp',
    model: 'notta',
    colours: {
      label: 'Wood',
      heading: 'Four hardwoods.',
      body: 'Ash, walnut, western maple or white oak, sustainably sourced. Tap a wood and the pendant changes in front of you.',
      options: [
        { id: 'oak', name: 'White Oak', swatch: '#c4a176', look: { wood: WOOD.notta.oak, woodRough: 0.5 } },
        { id: 'walnut', name: 'Walnut', swatch: '#5e3d29', look: { wood: WOOD.notta.walnut, woodRough: 0.42 } },
        { id: 'ash', name: 'Ash', swatch: '#d2bb95', look: { wood: WOOD.notta.ash, woodRough: 0.5 } },
        { id: 'maple', name: 'Western Maple', swatch: '#e0c9a2', look: { wood: WOOD.notta.maple, woodRough: 0.5 } },
      ],
    },
    facts: [
      { value: '23"', label: 'or 33" long' },
      { value: '4', label: 'hardwoods' },
      { value: '3000K', label: 'dimmable LED' },
    ],
    story: {
      eyebrow: '01 · Turned by hand',
      heading: 'No two are the same.',
      body: 'Each Notta is turned by hand in the Granville Island studio, so every groove and bead is its own. In 3D, shoppers see the rhythm of the turning from every side.',
    },
    detail: {
      eyebrow: '02 · The light',
      heading: 'Softly diffused, warm white.',
      body: 'A dimmable low-voltage LED glows through the ribbed shade at the base and warms the wood above it.',
    },
  },
  {
    slug: 'hollis-morris-bennington',
    brand: 'hollis+morris',
    place: 'Toronto',
    product: 'Bennington Vertical Pendant',
    price: 'from $1,750',
    domain: 'hollisandmorris.com',
    platform: 'Shopify',
    url: 'https://hollisandmorris.com/products/bennington-vertical-pendant-new-materials',
    shape: 'lamp',
    model: 'bennington',
    colours: {
      label: 'Wood',
      heading: 'Four woods, eight metals.',
      body: 'Solid white oak in natural, white or black, or natural walnut, with the metal end in any of eight finishes. Every combination, from one 3D model.',
      options: [
        { id: 'oak-natural', name: 'White Oak Natural', swatch: '#c9a175', look: { wood: '#c9a175' } },
        { id: 'oak-white', name: 'White Oak White', swatch: '#e6ded0', look: { wood: '#e4dccd' } },
        { id: 'oak-black', name: 'White Oak Black', swatch: '#2a2522', look: { wood: '#2a2522', woodRough: 0.6 } },
        { id: 'walnut', name: 'Walnut Natural', swatch: '#5e3d29', look: { wood: '#5e3d29', woodRough: 0.45 } },
      ],
    },
    finish: {
      label: 'Metal',
      options: [
        { id: 'brass', name: 'Brass', swatch: '#c9a253', look: METAL('#c9a253', 0.25) },
        { id: 'copper', name: 'Copper', swatch: '#c0784a', look: METAL('#c0784a', 0.28) },
        { id: 'stainless', name: 'Stainless', swatch: '#c8c8c8', look: METAL('#c8c8c8', 0.22) },
        { id: 'black', name: 'Black Powder Coat', swatch: '#1e1e1e', look: METAL('#1e1e1e', 0.6, 0.2) },
        { id: 'white', name: 'White Powder Coat', swatch: '#ececec', look: METAL('#ececec', 0.55, 0) },
        { id: 'antique-brass', name: 'Antique Brass', swatch: '#8f7340', look: METAL('#8f7340', 0.45) },
        { id: 'antique-bronze', name: 'Antique Bronze', swatch: '#6b5233', look: METAL('#6b5233', 0.45) },
        { id: 'oxidized-bronze', name: 'Oxidized Bronze', swatch: '#3f3a33', look: METAL('#3f3a33', 0.5) },
      ],
    },
    facts: [
      { value: '2', label: 'lengths' },
      { value: '4', label: 'woods' },
      { value: '8', label: 'metal finishes' },
    ],
    story: {
      eyebrow: '01 · Rhythm',
      heading: 'Light, punctuating wood.',
      body: 'A turned solid wood dowel, with LED slots that vary in size and spacing down its length. Alone it is a sculpture; in a cluster, an architectural composition.',
    },
    detail: {
      eyebrow: '02 · The end cap',
      heading: 'Plated or powder-coated.',
      body: 'A sleek metal end in eight finishes, from brass and copper to oxidized bronze. Shoppers can try every one against every wood.',
    },
  },
  {
    slug: 'lightmaker-edie',
    brand: 'Lightmaker Studio',
    place: 'Kingston, Ontario',
    product: 'Edie Pendant',
    domain: 'lightmakerstudio.com',
    platform: 'Shopify',
    url: 'https://www.lightmakerstudio.com/products/edie-pendant',
    shape: 'lamp',
    model: 'edie',
    colours: {
      label: 'Glass',
      heading: 'Glossy or sandblasted.',
      body: 'Hand-blown glass in a glossy or soft sandblasted finish, with vintage or blackened brass. Switch them and watch the light change.',
      options: [
        { id: 'glossy', name: 'Glossy', swatch: '#f4f1ec', look: { glassRough: 0.05 } },
        { id: 'sandblasted', name: 'Sandblasted', swatch: '#dcd8d2', look: { glassRough: 0.5 } },
      ],
    },
    finish: {
      label: 'Metal',
      options: [
        { id: 'vintage-brass', name: 'Vintage Brass', swatch: '#a8834a', look: METAL('#a8834a', 0.35) },
        { id: 'blackened-brass', name: 'Blackened Brass', swatch: '#2b2620', look: METAL('#2b2620', 0.45) },
      ],
    },
    facts: [
      { value: '5"', label: 'diameter' },
      { value: '18"+', label: 'height, to order' },
      { value: '2', label: 'glass finishes' },
    ],
    story: {
      eyebrow: '01 · Two forms',
      heading: 'Black and white, hand-blown.',
      body: 'Two pure shapes in hand-blown glass, with a Bauhaus contrast. A streamlined statement alone, a rhythm in a group of three.',
    },
    detail: {
      eyebrow: '02 · The join',
      heading: 'Brass, finished by hand.',
      body: 'Vintage or blackened brass where the two forms meet. In 3D, the reflections in the glass move as you turn it.',
    },
  },
  {
    slug: 'acre-made-winslow',
    brand: 'Acre Made',
    place: 'Lakeside, Ontario',
    product: 'Winslow Dining Table',
    price: 'from $5,975',
    domain: 'shopacremade.com',
    platform: 'Shopify',
    url: 'https://shopacremade.com/products/winslow-dining-table',
    shape: 'table',
    colours: {
      label: 'Finish',
      heading: 'Three oak finishes.',
      body: 'Natural, Traditional or Espresso oak, in three sizes. Tap a finish or a size and the table changes in front of you.',
      options: [
        { id: 'natural', name: 'Natural Oak', swatch: '#b8946c', look: { wood: '#a9825a' } },
        { id: 'traditional', name: 'Traditional Oak', swatch: '#6b4f3c', look: { wood: '#5c412f' } },
        { id: 'espresso', name: 'Espresso Oak', swatch: '#3b2b23', look: { wood: '#32241d' } },
      ],
    },
    finish: {
      label: 'Seats',
      options: [
        { id: '6-8', name: '6 to 8', swatch: '#8a7261', look: { length: 2.13 } },
        { id: '4-6', name: '4 to 6', swatch: '#8a7261', look: { length: 1.83 } },
        { id: '8-10', name: '8 to 10', swatch: '#8a7261', look: { length: 2.44 } },
      ],
    },
    facts: [
      { value: '3', label: 'finishes' },
      { value: '3', label: 'sizes' },
      { value: 'Solid', label: 'Canadian oak' },
    ],
    story: {
      eyebrow: '01 · Spindle legs',
      heading: 'Antique-inspired, solid oak.',
      body: 'Sculptural spindle legs and a top in genuine Canadian solid oak. A table like this sells on its details, and 3D lets shoppers walk right round it.',
    },
    detail: {
      eyebrow: '02 · The legs',
      heading: 'Turned, bead by bead.',
      body: 'Close enough to see every bead of the turning, from any angle, before a table worth thousands is built to order.',
    },
  },
  {
    slug: 'milestone-fushime',
    brand: 'Milestone Bag Co.',
    place: 'Coastal North Carolina',
    product: 'Fushime Tote',
    price: '$200',
    domain: 'milestonebagco.com',
    platform: 'Shopify',
    url: 'https://milestonebagco.com/products/fushime-tote-preorder',
    shape: 'tote',
    colours: {
      label: 'Leather',
      heading: 'Shown in black.',
      body: 'Black full grain leather with natural veg-tan trim. Every colour you offer would come from the same 3D model.',
      options: [{ id: 'black', name: 'Black', swatch: '#1b1a1a', look: { body: '#1b1a1a', trim: '#e6c7a1' } }],
    },
    facts: [
      { value: '15"', label: 'wide at top' },
      { value: '10"', label: 'high' },
      { value: '4"', label: 'deep' },
    ],
    story: {
      eyebrow: '01 · Full grain',
      heading: 'Veg-tanned and water resistant.',
      body: 'Full grain vegetable-tanned leather, a zip closure, and pockets inside and out.',
    },
    detail: {
      eyebrow: '02 · The handles',
      heading: 'Natural leather, knotted.',
      body: 'Natural veg-tan handles and trim, tied off at the top corners. In 3D, shoppers can see exactly how they sit.',
    },
  },
  {
    slug: 'alberta-boot-gambler',
    brand: 'Alberta Boot',
    place: 'Calgary',
    product: 'The Gambler',
    price: '$550',
    domain: 'albertaboot.ca',
    platform: 'Shopify',
    url: 'https://www.albertaboot.ca/products/the-gambler',
    shape: 'boot',
    colours: {
      label: 'Colour',
      heading: 'Chocolate or Black Grey.',
      body: 'Both colourways from one 3D model, stitching and collar included. Tap one and the boot changes in front of you.',
      options: [
        {
          id: 'chocolate',
          name: 'Chocolate',
          swatch: '#3b2a22',
          look: { shaft: '#3b2a22', foot: '#3b2a22', collar: '#9a6636', stitch: '#d9b88a', sole: '#c4935f', lining: '#a9784a' },
        },
        {
          id: 'black-grey',
          name: 'Black Grey',
          swatch: '#1f1f20',
          look: { shaft: '#1f1f20', foot: '#1f1f20', collar: '#4a4b4e', stitch: '#d8d8d8', sole: '#1a1a1a', lining: '#3a3a3a' },
        },
      ],
    },
    facts: [
      { value: '12"', label: 'shaft' },
      { value: 'Square', label: 'toe' },
      { value: '#', label: 'hand-numbered' },
    ],
    story: {
      eyebrow: '01 · The 1912 Collection',
      heading: 'Built for the risk-takers.',
      body: 'A limited, hand-numbered boot from the Calgary Stampede Founders Collection, with a modern square toe and a standard cowboy heel.',
    },
    detail: {
      eyebrow: '02 · The collar',
      heading: 'Suits of cards, laser-cut.',
      body: 'Card suits cut round the collar and signature embroidery down the shaft: the details that sell a $550 boot, close enough to inspect.',
    },
  },
  {
    slug: 'fellow-earthlings-andie',
    brand: 'Fellow Earthlings',
    place: 'Cayman Islands',
    product: 'ANDIE',
    price: '$600',
    domain: 'fellowearthlings.com',
    platform: 'Shopify',
    url: 'https://fellowearthlings.com/products/10mm-andie-008',
    shape: 'eyewear',
    colours: {
      label: 'Pair',
      heading: 'Five pairs, one of one.',
      body: 'Each ANDIE is a single pair. Tap one to see its acetate and lenses, and the button below goes to that exact pair.',
      options: [
        {
          id: '008',
          name: '008 Marble',
          swatch: '#95838a',
          url: 'https://fellowearthlings.com/products/10mm-andie-008',
          look: { acetate: ['#4e403e', '#95838a', '#cbc0b7'], lens: '#4a3426' },
        },
        {
          id: '009',
          name: '009 Tropical Summer',
          swatch: '#88d4a0',
          url: 'https://fellowearthlings.com/products/10mm-andie-009',
          look: { acetate: ['#c2e4df', '#88d4a0', '#d7d1a0'], lens: '#4a3426' },
        },
        {
          id: '011',
          name: '011 Tropical Sunset',
          swatch: '#e0b277',
          url: 'https://fellowearthlings.com/products/10mm-andie-010-copy',
          look: { acetate: ['#ecd09e', '#f1e4cb', '#c98845'], lens: '#e9dfcf', mirror: 0.85 },
        },
        {
          id: '012',
          name: '012 Marble',
          swatch: '#917f83',
          url: 'https://fellowearthlings.com/products/10mm-andie-012',
          look: { acetate: ['#594d4c', '#917f83', '#dacec0'], lens: '#4a3426' },
        },
        {
          id: '013',
          name: '013 Tropical Summer',
          swatch: '#4f7834',
          url: 'https://fellowearthlings.com/products/10mm-andie-013',
          look: { acetate: ['#d6e5bf', '#4f7834', '#6ddc86'], lens: '#4a3426' },
        },
      ],
    },
    facts: [
      { value: '10mm', label: 'recycled acetate' },
      { value: '1/1', label: 'each pair' },
      { value: '100%', label: 'UVA/UVB' },
    ],
    story: {
      eyebrow: '01 · 10mm acetate',
      heading: 'Chunky, recycled, one of one.',
      body: 'Thick recycled acetate in a bold rectangular shape. Every pair is different, which is exactly why shoppers want to turn it in their hands.',
    },
    detail: {
      eyebrow: '02 · The lenses',
      heading: 'Zeiss Vision lenses.',
      body: 'Solid brown or ivory mirror, with full UVA and UVB protection. Zoom in on the hinge, the bevel and the pattern of the acetate.',
    },
  },
]

/** With no matching slug, an unbranded sample so no lead's name shows to strangers. */
const SAMPLE: Lead = {
  ...LEADS[1],
  slug: 'sample',
  brand: 'Your brand',
  place: 'Your studio',
  product: 'Your pendant',
  price: undefined,
  domain: 'your site',
  platform: 'Shopify, Squarespace or WordPress',
  url: 'mailto:tanghansel@gmail.com?subject=3D%20product%20demo',
}

export function findLead(slug: string | null): Lead {
  return LEADS.find((l) => l.slug === slug) ?? SAMPLE
}
