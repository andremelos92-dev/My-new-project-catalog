import { useEffect, useState } from 'react'
import { BUNDLED_TABLES } from './data/towerTables.js'

export const FLOW_TYPES = ['Cross Flow', 'Counter Flow', 'Closed Circuit']
export const SERIES = ['EC', 'VX', 'EX', 'FH', 'TKS']
export const FLOW_UNITS = { 'l/s': 1, 'm3/h': 1 / 3.6, 'l/m': 1 / 60 }
export const AIR_INTAKES = ['1', '2', '4']
export const CURRENCIES = ['AUD', 'USD', 'NZD', 'MYR', 'SGD']
export const QUOTE_STATUSES = ['Open', 'Sent', 'PendingPO', 'Won', 'Lost', 'Cancelled', 'Closed']
export const QUOTE_TYPES = ['Normal', 'Freehand']

// Customization options offered for every selection, grouped like the bid form.
// The first option of each specification is the default (no add-on price).
// Edit this list to change what can be picked.
const D = (name) => `${name} (Default)`
export const COMPONENT_GROUPS = [
  {
    group: 'Materials & Construction',
    specs: [
      ['Main Framework', [D('Pultruded FRP'), 'SS 304', 'SS 316', 'HDG Steel']],
      ['Hardware (Bolt & Nut)-Wetted', [D('SS 304'), 'SS 316']],
      ['Hardware (Bolt & Nut)-Non-Wetted', [D('HDG'), 'SS 304', 'SS 316']],
      ['Ladder', [D('PFRP (AS 1657 standard)'), 'SS 304', 'SS 316', 'HDG', 'Aluminium']],
      ['Handrail', [D('PFRP (AS 1657 standard)'), 'PFRP', 'SS 304', 'SS 316', 'HDG', 'Aluminium']],
      ['Safety Cage', [D('PFRP (AS 1657 standard)'), 'SS 304', 'SS 316', 'HDG', 'Aluminium']],
      ['Infill', [D('PVC'), 'PP']],
      ['Drift Eliminator', [D('PVC'), 'PP']],
      ['Fan Deck', [D('FRP'), 'SS 304', 'SS 316']],
      ['Casing', [D('FRP'), 'SS 304', 'SS 316']],
      ['Casing Thickness', [D('FRP (2mm thickness)'), 'FRP (3mm thickness)']],
      ['Fan Cylinder', [D('FRP'), 'SS 304', 'SS 316']],
      ['Cold Water Basin', [D('FRP'), 'SS 304', 'SS 316']],
      ['Cold Water Basin Supporting Framework', [D('HDG'), 'SS 304', 'SS 316']],
      ['Basin Piping (Water Outlet)', [D('PVC'), 'SS304', 'SS316']],
      ['Basin Piping (Overflow, Drain & Make-up)', [D('SS304'), 'SS316']],
      ['Water Distribution System', [D('Default'), 'Spray Nozzle', 'Gravity Basin']],
      ['Hot Water Basin', [D('FRP'), 'SS 304', 'SS 316']],
      ['FRP Hot Water Basin Cover', [D('N/A'), 'FRP']],
    ],
  },
  {
    group: 'Mechanical Equipment',
    specs: [
      ['Fan Blade', [D('Aluminum Alloy'), 'FRP']],
      ['Motor Brand', [D('TECO (Supplied By TTA)'), 'WEG', 'ABB']],
      ['Motor Efficiency Rating', [D('MEPS IE 3 (3Phase/380-415V/50Hz)'), 'MEPS IE 4 (3Phase/380-415V/50Hz)']],
      ['Type of Drive', [D('Belt & Pulley'), 'Gear Drive', 'Direct Drive']],
    ],
  },
  {
    group: 'Piping Details',
    specs: [
      ['Water Inlet Type', [D('External'), 'Internal']],
      ['Flange Standard (Inlet, Outlet & Balancing)', [D('Table E'), 'ANSI 150', 'PN16']],
      ['Thread Standard (Drain, Overflow & Make-up)', [D('BSP Thread'), 'NPT Thread']],
      ['Inlet Louver', [D('PVC (Bonded)'), 'FRP']],
    ],
  },
  {
    group: 'Details & Additional',
    specs: [
      ['Suction Screen', [D('FRP c/w SS304 Mesh'), 'SS304']],
      ['Float Valve c/w Ball', [D('Brass Float Valve c/w Bronze Ball'), 'SS304 Float Valve c/w SS304 Ball']],
      ['Fan Guard', [D('SS 304'), 'HDG']],
      ['Vibration Switch', [D('No'), 'Yes']],
      ['Mechanical Support', [D('HDG'), 'SS 304', 'SS 316']],
    ],
  },
]

export const SERVICES = [
  'Factory Acceptance Test (CTI ATC-105(S), ATC-128, STD-163)',
  'Site Acceptance Test (CTI ATC-105(S), ATC-128, STD-163)',
  'Acoustic Performance Evaluation (Noise Test)',
  'Mechanical Integrity Assessment (Vibration Test)',
  'Structural Engineering Analysis',
  '3D Engineering Modelling Services',
]

// Spare parts and tools quoted with a selection (TruWise "Special & Commissioning Tools").
export const SPARE_PARTS = ['Special Tools For Erection', 'Construction & Commissioning Spare Parts', 'Operational Spare Parts']
export const COVERAGE_PERIODS = ['N/A', '1 Year', '2 Years', '3 Years', '5 Years']
export const defaultSpareParts = () => SPARE_PARTS.map((name) => ({ name, period: 'N/A', spec: '', qty: 0, uom: '', perCell: 0, cost: 0, list: 0 }))

// RFQ workflow steps shown on a selection.
export const RFQ_STEPS = ['Submit', 'AE Review', 'Costing', 'Sales Submit']
export const RFQ_CATEGORIES = ['Special Design', 'Material', 'Costing', 'Drawing', 'Others']
export const RFQ_STATUSES = ['Pending', 'In Review', 'Approved', 'Rejected']
export const ITEM_CATEGORIES = ['Material', 'Service', 'Freight', 'Installation', 'Others']

// Quotation terms. Each list's first entry is the usual default; "Custom" lets you type your own.
export const ISSUING_COMPANIES = ['TRUWATER TECHNOLOGIES (AUSTRALIA) PTY LTD', 'Truwater Cooling Towers Sdn Bhd', 'Truwater Singapore Pte Ltd', 'Truwater (Thailand) Co., Ltd.']
export const INCOTERMS = ['EXW', 'FCA', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF', 'CNF']
export const TERMS = {
  delivery: [
    '10-12 weeks ex-factory upon confirmation of order or PO is issued or delivery period is subject to the work programme or work schedule provided, if applicable.',
    '12-14 weeks ex-factory upon confirmation of order or PO is issued or delivery period is subject to the work programme or work schedule provided, if applicable.',
    '8 - 10 weeks upon confirmation of the order or PO is issued or delivery period is subject to the work programme or work schedule provided, if applicable.',
  ],
  paymentTerms: ['30 days upon of delivery.', '60 days upon of delivery.', '90 days upon of delivery.', '6 months upon of delivery.', 'To be negotiate'],
  validity: ['This Quotation is valid for 30days from the of the Quotation issued.', 'This Quotation is valid for 60days from the of the Quotation issued.', 'To be arrange'],
  warranty: [
    '12 months from date of installation or 18 months from ex-factory. Should the Client request a longer duration of warranty period from there will be an additional cost imposed on the extension of the warranty period.',
    '24 months from date of installation or 36 months from ex-factory. Should the Client request a longer duration of warranty period from there will be an additional cost imposed on the extension of the warranty period.',
  ],
  exclusion: [
    [
      '1) Crane, Unloading & Hoisting the components TO an elevated LEVEL',
      '2) Steel Beams',
      '3) Steel Spring Isolator, anchor bolts & rawl plugs',
      '4) Piping AND pipe support',
      '5) Scaffolding & required safety equipment',
      '6) Disposal OF packing crates',
      '7) Testing & Commissioning',
      '8) Levelling OF plinth',
    ].join('\n'),
  ],
}
export const TAX_OPTIONS = [
  ['Tax Not Included', 0],
  ['GST 10%', 10],
]

export const isDefault = (option) => /\(Default\)$/.test(option || '')

export function optionsFor(spec) {
  for (const g of COMPONENT_GROUPS) {
    const found = g.specs.find(([name]) => name === spec)
    if (found) return found[1]
  }
  return []
}

// Every specification at its default option, with no add-on price.
export function defaultComponents() {
  return COMPONENT_GROUPS.flatMap(({ group, specs }) =>
    specs.map(([spec, options]) => ({ group, spec, option: options[0], cost: 0, list: 0 })),
  )
}

export function defaultServices() {
  return SERVICES.map((name) => ({ name, option: D('No'), cost: 0, list: 0 }))
}

// Fills in parts a selection saved by an older version does not have yet:
// new component rows, spare parts and additional items. Customized rows that
// are no longer in the list are kept so their prices are not lost.
export function withDefaults(s) {
  const saved = s.components || []
  const components = defaultComponents().map((d) => saved.find((c) => c.spec === d.spec) || d)
  for (const c of saved) if (!components.includes(c) && !isDefault(c.option)) components.push(c)
  return {
    ...s,
    components,
    services: s.services?.length ? s.services : defaultServices(),
    spareParts: s.spareParts?.length ? s.spareParts : defaultSpareParts(),
    additionalItems: s.additionalItems || [],
    rfqStep: s.rfqStep || 0,
  }
}

export const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

const markup = (s) => 1 + num(s.markup) / 100

// Prices for one selection (per unit): the model, the add-ons, and the totals.
export function pricing(s) {
  const extras = (s.additionalItems || []).map((a) => ({ cost: num(a.cost) * num(a.qty), list: num(a.list) * num(a.qty) }))
  const lines = [...(s.components || []), ...(s.services || []), ...(s.spareParts || []), ...extras]
  const addCost = lines.reduce((sum, c) => sum + num(c.cost), 0)
  const addList = lines.reduce((sum, c) => sum + num(c.list), 0)
  const modelSelling = num(s.listPrice) * markup(s)
  const addSelling = addList * markup(s)
  return {
    modelSelling,
    sellingOf: (line) => num(line.list) * markup(s),
    addCost,
    addList,
    addSelling,
    totalCost: num(s.modelCost) + addCost,
    totalList: num(s.listPrice) + addList,
    totalSelling: modelSelling + addSelling,
  }
}

// Heat rejected in kW: flow (L/s) x 4.186 kJ/kg·K x range (°C).
export function heatRejection(s) {
  const range = num(s.inletTemp) - num(s.outletTemp)
  return num(s.flowRate) > 0 && range > 0 ? num(s.flowRate) * 4.186 * range : 0
}

// Heat rejection in refrigeration tons (1 RT = 3.517 kW).
export const hrtTons = (s) => heatRejection(s) / 3.517

const close = (a, b) => Math.abs(a - b) < 0.15

// Finds the rated condition to select from: the design point itself if the
// table has it, otherwise the nearest harder condition (warmer wet bulb, wider
// range, closer approach), so a model rated there also meets the design.
function matchCondition(table, design) {
  const exact = table.conditions.findIndex(
    (c) => close(c.wetBulb, design.wetBulb) && close(c.range, design.range) && close(c.approach, design.approach),
  )
  if (exact >= 0) return { index: exact, exact: true }
  let best = null
  table.conditions.forEach((c, index) => {
    if (c.wetBulb < design.wetBulb - 0.05 || c.range < design.range - 0.05 || c.approach > design.approach + 0.05) return
    const distance = (c.wetBulb - design.wetBulb) ** 2 + (c.range - design.range) ** 2 + (design.approach - c.approach) ** 2
    if (!best || distance < best.distance) best = { index, exact: false, distance }
  })
  return best
}

// Models able to take the flow per cell at the design conditions, smallest first.
// Table flows are per cell.
export function searchModels(tables, f) {
  const flow = num(f.flowRate)
  const wetBulb = num(f.wetBulb)
  const range = num(f.inletTemp) - num(f.outletTemp)
  const approach = num(f.outletTemp) - wetBulb
  if (!flow || !f.wetBulb || range <= 0 || approach <= 0) {
    return { results: [], message: 'Enter the flow rate, inlet, outlet and wet bulb temperatures, then search.' }
  }
  const cells = Math.max(1, num(f.cells) || 1)
  const perCell = flow / cells
  const design = { wetBulb, range, approach }
  const results = []
  let searched = 0
  for (const table of tables) {
    if (f.flowType && table.flowType !== f.flowType) continue
    if (f.series && table.series !== f.series) continue
    searched++
    const match = matchCondition(table, design)
    if (!match) continue
    const cond = table.conditions[match.index]
    for (const model of table.models) {
      const rated = model.flows[match.index]
      if (!(rated >= perCell)) continue
      results.push({
        key: `${table.id}:${model.name}`,
        table,
        model: model.name,
        rated,
        margin: (rated / perCell - 1) * 100,
        condition: cond,
        exact: match.exact,
      })
    }
  }
  results.sort((a, b) => a.rated - b.rated || a.model.localeCompare(b.model))
  const message =
    searched === 0
      ? 'No performance table loaded for this flow type and series. Import one below, or enter the model by hand.'
      : results.length === 0
        ? 'No model in the loaded tables meets these conditions. Try more cells, or enter the model by hand.'
        : ''
  return { results, perCell, message }
}

const TYPE_NAMES = { counterflow: 'Counter Flow', crossflow: 'Cross Flow', 'closed-circuit': 'Closed Circuit' }

// Accepts a performance-table export: one table, { table }, { tables } or a list of tables.
export function parseTables(json) {
  const list = Array.isArray(json) ? json : json.tables || [json.table || json]
  return list.map((t) => {
    if (!t.maker || !Array.isArray(t.conditions) || !Array.isArray(t.models)) {
      throw new Error('Each table needs a maker, a list of conditions and a list of models.')
    }
    const conditions = t.conditions.map((c) => ({ wetBulb: +c.wetBulb, range: +c.range, approach: +c.approach }))
    const models = t.models.map((m) => {
      if (!m.name || !Array.isArray(m.flows) || m.flows.length !== conditions.length) {
        throw new Error(`Model ${m.name || '(no name)'} does not have one flow per condition.`)
      }
      return { name: m.name, flows: m.flows.map(Number) }
    })
    const type = String(t.flowType || t.towerType || '').toLowerCase().replace(/\s+/g, '-')
    return {
      id: t.id || `${t.maker}-${t.series || ''}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      maker: t.maker,
      series: String(t.series || '').replace(/-S$/, ''),
      flowType: TYPE_NAMES[type] || TYPE_NAMES[type.replace('-flow', 'flow')] || FLOW_TYPES.find((f) => f.toLowerCase() === type.replace('-', ' ')) || 'Counter Flow',
      source: t.fileName || t.source || '',
      conditions,
      models,
    }
  })
}

const TABLES_KEY = 'rfq-tower-tables'

function loadImported() {
  try {
    return JSON.parse(localStorage.getItem(TABLES_KEY)) || []
  } catch {
    return []
  }
}

// Bundled tables plus any imported in this browser (an import replaces a table with the same id).
export function useTowerTables() {
  const [imported, setImported] = useState(loadImported)
  useEffect(() => {
    localStorage.setItem(TABLES_KEY, JSON.stringify(imported))
  }, [imported])
  const ids = new Set(imported.map((t) => t.id))
  return {
    tables: [...BUNDLED_TABLES.filter((t) => !ids.has(t.id)), ...imported],
    add: (tables) => setImported((list) => [...list.filter((t) => !tables.some((n) => n.id === t.id)), ...tables]),
    removeTable: (id) => setImported((list) => list.filter((t) => t.id !== id)),
    isImported: (id) => ids.has(id),
  }
}

const conditions = (s) => `${fmt(s.inletTemp)}/ ${fmt(s.outletTemp)}/ ${fmt(s.wetBulb)} °C`

// Every priced line a quotation is made of: each selection (model plus its
// customized parts) times its quantity, then any freehand lines.
export function quotationLines(q, selections) {
  const lines = []
  ;(q.items || []).forEach((item, i) => {
    const raw = selections.find((x) => x.id === item.selectionId)
    if (!raw) return
    const s = withDefaults(raw)
    const p = pricing(s)
    const qty = num(item.qty) || 1
    const no = i + 1
    lines.push({
      key: `${s.id}`,
      no: String(no),
      main: true,
      item,
      name: `${s.model || s.code}${num(s.cells) ? ` x ${s.cells} Cell${num(s.cells) === 1 ? '' : 's'}` : ''}`,
      spec: `${s.flowType ? `${s.flowType}: ` : ''}${conditions(s)}${num(s.flowRate) ? `@${fmt(s.flowRate)} l/s` : ''}`,
      qty,
      cost: num(s.modelCost),
      selling: p.modelSelling,
    })
    const extras = [
      ...s.components.filter((c) => !isDefault(c.option) && (num(c.cost) || num(c.list))).map((c) => [c.spec, c.option, num(c.cost), num(c.list)]),
      ...s.services.filter((c) => !isDefault(c.option)).map((c) => [c.name, c.option, num(c.cost), num(c.list)]),
      ...s.spareParts.filter((c) => num(c.cost) || num(c.list)).map((c) => [c.name, c.spec || c.period, num(c.cost), num(c.list)]),
      ...s.additionalItems.map((c) => [c.item || c.category, c.description, num(c.cost) * num(c.qty), num(c.list) * num(c.qty)]),
    ]
    extras.forEach(([name, spec, cost, list], k) =>
      lines.push({ key: `${s.id}-${k}`, no: `${no}.${10 + k}`, name, spec, qty, cost, selling: p.sellingOf({ list }) }),
    )
  })
  ;(q.lines || []).forEach((l, k) => {
    lines.push({ key: `free-${k}`, no: `F${k + 1}`, free: k, name: l.name, spec: l.spec, qty: num(l.qty), uom: l.uom, cost: num(l.cost), selling: num(l.price) })
  })
  return lines
}

export function quotationFigures(q, selections) {
  const lines = quotationLines(q, selections)
  const cost = lines.reduce((t, l) => t + l.cost * l.qty, 0)
  const selling = lines.reduce((t, l) => t + l.selling * l.qty, 0)
  const discount = num(q.discount)
  const net = selling - discount
  const tax = (net * num(q.taxRate)) / 100
  return { lines, cost, selling, discount, net, tax, total: net + tax, profit: net - cost, margin: net ? ((net - cost) / net) * 100 : 0 }
}

export function fmt(n, digits = 1) {
  return Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: digits })
}

export function price(n) {
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Next selection code for a project: SLC-<ref>-01, -02, …
export function nextSelectionCode(project, selections) {
  const base = `SLC-${(project?.ref || 'QS').replace(/\s+/g, '')}`
  const used = selections.filter((s) => s.projectId === (project?.id || '')).map((s) => Number(String(s.code).split('-').pop()) || 0)
  return `${base}-${String(Math.max(0, ...used) + 1).padStart(2, '0')}`
}
