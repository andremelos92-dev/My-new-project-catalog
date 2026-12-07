import { createContext, useContext, useEffect, useReducer, useState } from 'react'
import { defaultComponents, defaultServices } from './towers.js'

const STORAGE_KEY = 'rfq-tracker-v1'

export const STATUSES = ['New RFQ', 'Preparing', 'Submitted', 'Negotiating', 'On hold', 'Won', 'Lost']
export const CLOSED = ['Won', 'Lost']
export const PROJECT_TYPES = ['New Construction', 'Replacement', 'Spare Part']
export const SECTORS = ['Commercial', 'Industrial', 'Data Centre', 'Healthcare', 'Education', 'Government', 'Others']
export const DOC_STATUSES = ['To do', 'In progress', 'Ready', 'Sent', 'Needs update']
export const DEFAULT_DOCS = ['RFQ form', 'Technical proposal', 'Commercial proposal']
export const ACTIVITY_TYPES = ['Note', 'Sent', 'Email', 'Call', 'Meeting']

const EMPTY = { contacts: [], projects: [], docs: [], activities: [], selections: [], quotations: [] }

export function newId() {
  return crypto.randomUUID()
}

// Local date (not UTC) as YYYY-MM-DD, `n` days from today.
export function inDays(n) {
  const d = new Date(Date.now() + n * 864e5)
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
}

export function today() {
  return inDays(0)
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return saved ? { ...EMPTY, ...saved } : EMPTY
  } catch {
    return EMPTY
  }
}

// Removing a record also cleans up anything that points at it, so the UI never
// shows links to things that no longer exist.
function removeRecord(state, collection, id) {
  const next = { ...state, [collection]: state[collection].filter((r) => r.id !== id) }
  if (collection === 'contacts') {
    next.projects = next.projects.map((p) => (p.contactId === id ? { ...p, contactId: '' } : p))
  }
  if (collection === 'projects') {
    next.docs = next.docs.filter((d) => d.projectId !== id)
    next.activities = next.activities.filter((a) => a.projectId !== id)
    next.selections = next.selections.filter((s) => s.projectId !== id)
    next.quotations = next.quotations.filter((q) => q.projectId !== id)
  }
  if (collection === 'selections') {
    next.quotations = next.quotations.map((q) => ({ ...q, items: (q.items || []).filter((i) => i.selectionId !== id) }))
  }
  return next
}

function saveRecord(state, collection, record) {
  const list = state[collection]
  const exists = list.some((r) => r.id === record.id)
  return {
    ...state,
    [collection]: exists
      ? list.map((r) => (r.id === record.id ? { ...r, ...record } : r))
      : [...list, { createdAt: new Date().toISOString(), ...record }],
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'save':
      return saveRecord(state, action.collection, action.record)
    case 'remove':
      return removeRecord(state, action.collection, action.id)
    case 'replace':
      return { ...EMPTY, ...action.data }
    default:
      return state
  }
}

export function useStore() {
  const [data, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }, [data])

  return {
    data,
    // Returns the record's id, so a new record can be linked or opened right away.
    save: (collection, record) => {
      const full = { id: newId(), ...record }
      dispatch({ type: 'save', collection, record: full })
      return full.id
    },
    remove: (collection, id) => dispatch({ type: 'remove', collection, id }),
    replace: (newData) => dispatch({ type: 'replace', data: newData }),
    log: (projectId, type, text) => {
      dispatch({ type: 'save', collection: 'activities', record: { id: newId(), projectId, type, text, date: today() } })
    },
  }
}

export function exportData(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `rfq-tracker-backup-${today()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export async function readImport(file) {
  const data = JSON.parse(await file.text())
  if (!Array.isArray(data.projects) || !Object.keys(EMPTY).every((key) => Array.isArray(data[key] ?? []))) {
    throw new Error('This file is not an RFQ tracker backup.')
  }
  return data
}

export function sampleData() {
  const now = new Date().toISOString()
  const sarah = newId()
  const tom = newId()
  const bondi = newId()
  const hospital = newId()
  const school = newId()
  const doc = (projectId, name, status, extra = {}) => ({ id: newId(), projectId, name, status, revision: '0', createdAt: now, ...extra })
  const sel1 = newId()
  const sel2 = newId()
  const withAddOns = (changes) =>
    defaultComponents().map((c) => (changes[c.spec] ? { ...c, ...changes[c.spec] } : c))
  const act = (projectId, type, date, text) => ({ id: newId(), projectId, type, date, text, createdAt: now })
  return {
    contacts: [
      { id: sarah, name: 'Sarah Nguyen', company: 'Scentre Group', title: 'Project Manager', email: 'sarah@example.com', phone: '0400 000 001', createdAt: now },
      { id: tom, name: 'Tom Reid', company: 'Built Pty Ltd', title: 'Estimator', email: 'tom@example.com', phone: '0400 000 002', createdAt: now },
    ],
    projects: [
      { id: bondi, ref: 'TTA0160', name: 'Westfield Bondi Stage 2', client: 'Scentre Group', contactId: sarah, status: 'Preparing', received: inDays(-6), due: inDays(3), value: 185000, nextAction: 'Finish technical proposal', nextDate: inDays(0), notes: '', country: 'Australia', projectType: 'New Construction', sector: 'Commercial', consultant: 'Engineered Environments', quarter: 'Q2', quarterYear: 2027, createdAt: now },
      { id: hospital, ref: 'TTA0152', name: 'Northern Hospital Plant Room', client: 'Built Pty Ltd', contactId: tom, status: 'Submitted', received: inDays(-40), due: inDays(-20), value: 92000, nextAction: '', nextDate: '', notes: 'Sent preliminary pricing only, full quote once drawings are final.', createdAt: now },
      { id: school, ref: 'TTA0149', name: 'Parramatta School Upgrade', client: 'Built Pty Ltd', contactId: tom, status: 'Negotiating', received: inDays(-60), due: inDays(-45), value: 64000, nextAction: 'Resend commercial proposal Rev 1', nextDate: inDays(-2), notes: '', createdAt: now },
    ],
    docs: [
      doc(bondi, 'RFQ form', 'Ready'),
      doc(bondi, 'Technical proposal', 'In progress'),
      doc(bondi, 'Commercial proposal', 'To do'),
      doc(hospital, 'Preliminary quotation', 'Sent', { sentDate: inDays(-18) }),
      doc(hospital, 'Technical proposal', 'To do'),
      doc(school, 'Technical proposal', 'Sent', { sentDate: inDays(-44) }),
      doc(school, 'Commercial proposal', 'Needs update', { sentDate: inDays(-44), notes: 'Client asked to remove the night works allowance.' }),
    ],
    selections: [
      {
        id: sel1, projectId: bondi, code: 'SLC-TTA0160-01', date: inDays(-3), flowType: 'Counter Flow', series: 'EC', model: 'ECF0711D2-2B-1',
        cells: 2, airIntakes: '2', ctiCertified: 'Yes', flowRate: 60, inletTemp: 35, outletTemp: 29.5, wetBulb: 24, quantity: 1,
        currency: 'AUD', markup: 0, lowNoiseFan: 'N/A', others: 'N/A', remarks: '', modelCost: 42063.04, listPrice: 51060,
        components: withAddOns({
          'Hardware (Bolt & Nut)-Non-Wetted': { option: 'SS 304', cost: 106.69, list: 130 },
          'Cold Water Basin Supporting Framework': { option: 'SS 304', cost: 2458.91, list: 2990 },
          'Basin Piping (Water Outlet)': { option: 'SS304', cost: 2595.76, list: 3150 },
        }),
        services: defaultServices(), createdAt: now,
      },
      {
        id: sel2, projectId: bondi, code: 'SLC-TTA0160-02', date: inDays(-2), flowType: 'Cross Flow', series: 'VX', model: 'VXF2220B-2-1',
        cells: 2, airIntakes: '2', ctiCertified: 'Yes', flowRate: 71.7, inletTemp: 35, outletTemp: 29.5, wetBulb: 24, quantity: 1,
        currency: 'AUD', markup: 0, lowNoiseFan: 'N/A', others: 'N/A', remarks: '', modelCost: 30022.89, listPrice: 36450,
        leadTime: 10.5, containers: '1 x 40ft HC', drawing: 'VXF-2220B-2',
        components: withAddOns({
          'Hardware (Bolt & Nut)-Non-Wetted': { option: 'SS 304', cost: 167.84, list: 200 },
          Handrail: { option: 'PFRP', cost: 4289.63, list: 5210 },
          'Cold Water Basin Supporting Framework': { option: 'SS 304', cost: 2274.97, list: 2760 },
          'Basin Piping (Water Outlet)': { option: 'SS304', cost: 724.13, list: 880 },
          'FRP Hot Water Basin Cover': { option: 'FRP', cost: 424.64, list: 520 },
          'Float Valve c/w Ball': { option: 'SS304 Float Valve c/w SS304 Ball', cost: 189.87, list: 230 },
          'Mechanical Support': { option: 'SS 304', cost: 1092.74, list: 1330 },
        }),
        services: defaultServices(), createdAt: now,
      },
    ],
    quotations: [
      { id: newId(), projectId: bondi, name: 'TTA0160 Westfield Bondi Stage 2', number: 'TTA/AST/12098/2026', date: inDays(-2), company: 'Scentre Group', type: 'Normal', currency: 'AUD', status: 'Open', incoterm: 'DAP', salesUser: 'Andre Santos', items: [{ selectionId: sel2, qty: 1 }], createdAt: now },
    ],
    activities: [
      act(bondi, 'Note', inDays(-6), 'RFQ received.'),
      act(hospital, 'Note', inDays(-40), 'RFQ received.'),
      act(hospital, 'Sent', inDays(-18), 'Sent Preliminary quotation (Rev 0).'),
      act(school, 'Sent', inDays(-44), 'Sent Technical proposal and Commercial proposal (Rev 0).'),
      act(school, 'Call', inDays(-5), 'Tom called: wants the night works allowance removed and a revised price.'),
    ],
  }
}

export const StoreContext = createContext(null)

export function useStoreContext() {
  return useContext(StoreContext)
}

// "0" -> "1", "A" -> "B"; anything else is left for the user to change.
function nextRevision(rev) {
  if (/^\d+$/.test(rev)) return String(Number(rev) + 1)
  if (/^[A-Ya-y]$/.test(rev)) return String.fromCharCode(rev.charCodeAt(0) + 1)
  return rev
}

// Marks a document sent and logs it. Sending again after a previous send is a new revision.
export function useMarkSent() {
  const { save, log } = useStoreContext()
  return (d) => {
    const revision = d.sentDate ? nextRevision(d.revision || '0') : d.revision || '0'
    save('docs', { id: d.id, status: 'Sent', sentDate: today(), revision })
    log(d.projectId, 'Sent', `Sent ${d.name} (Rev ${revision}).`)
  }
}

// Routes look like "#/projects" or "#/projects/<id>".
export function useRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return { section: route[0] || 'home', id: route[1] }
}

export function navigate(path) {
  window.location.hash = `/${path}`
}
