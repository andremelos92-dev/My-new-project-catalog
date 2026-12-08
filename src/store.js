import { createContext, useContext, useEffect, useReducer, useState } from 'react'
import { defaultComponents, defaultServices } from './towers.js'

const STORAGE_KEY = 'rfq-tracker-v1'
const USER_KEY = 'rfq-user'
const BACKUP_KEY = 'rfq-last-backup'

export const STATUSES = ['New RFQ', 'Preparing', 'Submitted', 'Negotiating', 'On hold', 'Won', 'Lost']
export const CLOSED = ['Won', 'Lost']
export const PROJECT_TYPES = ['New Construction', 'Replacement', 'Spare Part']
export const SECTORS = [
  'Manufacturing', 'Commercial Building', 'District Cooling', 'Education', 'Food & Beverage', 'Government', 'Healthcare', 'Hotel',
  'Oil & Gas', 'Petrol Chemical', 'Power', 'Pulp & Paper', 'Semiconductor', 'Shopping & Retails', 'Steel Mill', 'Transportation Hub', 'Others',
]
export const ACCOUNT_TYPES = ['Agent', 'Internal', 'Owner', 'Contractor', 'Consultant', 'Main Contractor']
export const ACCOUNT_STATUSES = ['Active', 'Suspend']
export const DOC_STATUSES = ['To do', 'In progress', 'Ready', 'Sent', 'Needs update']
export const DEFAULT_DOCS = ['RFQ form', 'Technical proposal', 'Commercial proposal']
export const ACTIVITY_TYPES = ['Note', 'Sent', 'Email', 'Call', 'Meeting']
export const LEAD_STAGES = ['Identified', 'Qualified', 'Expecting RFQ', 'Converted', 'Dropped']
export const OPEN_LEAD_STAGES = ['Identified', 'Qualified', 'Expecting RFQ']
export const CONTACT_ROLES = ['Decision maker', 'Project manager', 'Engineer', 'Estimator', 'Purchasing', 'Other']

const EMPTY = { team: [], companies: [], leads: [], tasks: [], contacts: [], projects: [], docs: [], activities: [], selections: [], quotations: [] }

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
    return saved ? migrate({ ...EMPTY, ...saved }) : EMPTY
  } catch {
    return EMPTY
  }
}

// Older data kept the company only as text on contacts ("company") and projects
// ("client"). Turn those names into company records and link them up.
function migrate(state) {
  return sync(followUpsToTasks(linkCompanies(state)))
}

// Company follow-ups used to be a single next action on the company; they are tasks now.
function followUpsToTasks(state) {
  const old = state.companies.filter((c) => c.nextAction || c.nextDate)
  if (old.length === 0) return state
  return {
    ...state,
    tasks: [
      ...state.tasks,
      ...old.map((c) => ({ id: newId(), companyId: c.id, ownerId: c.ownerId || '', text: c.nextAction || 'Follow up', dueDate: c.nextDate || '', done: false, createdAt: new Date().toISOString() })),
    ],
    companies: state.companies.map((c) => (c.nextAction || c.nextDate ? { ...c, nextAction: '', nextDate: '' } : c)),
  }
}

function linkCompanies(state) {
  if (state.companies.length > 0 || (state.contacts.length === 0 && state.projects.length === 0)) return state
  const companies = []
  const idFor = (name) => {
    const clean = String(name || '').trim()
    if (!clean) return ''
    let c = companies.find((x) => x.name.toLowerCase() === clean.toLowerCase())
    if (!c) {
      c = { id: newId(), name: clean, accountType: 'Contractor', status: 'Active', country: 'Australia', createdAt: new Date().toISOString() }
      companies.push(c)
    }
    return c.id
  }
  const contacts = state.contacts.map((c) => ({ ...c, companyId: c.companyId || idFor(c.company) }))
  const projects = state.projects.map((p) => {
    if (p.members) return p
    const contact = contacts.find((c) => c.id === p.contactId)
    const companyId = idFor(p.client) || contact?.companyId || ''
    return companyId || p.contactId ? { ...p, members: [{ companyId, contactId: p.contactId || '' }] } : { ...p, members: [] }
  })
  return { ...state, companies, contacts, projects }
}

// Keeps the derived text fields in step with the links: a contact's "company"
// name, and a project's "client" / "contactId" (its first contact row).
function sync(state) {
  const name = (id) => state.companies.find((c) => c.id === id)?.name
  const contacts = state.contacts.map((c) => (c.companyId && name(c.companyId) !== c.company ? { ...c, company: name(c.companyId) || c.company } : c))
  const projects = state.projects.map((p) => {
    const first = p.members?.[0]
    if (!first) return p
    const client = name(first.companyId) || ''
    const contactId = first.contactId || ''
    return p.client === client && p.contactId === contactId && p.companyId === first.companyId ? p : { ...p, client, contactId, companyId: first.companyId || '' }
  })
  return { ...state, contacts, projects }
}

// Removing a record also cleans up anything that points at it, so the UI never
// shows links to things that no longer exist.
function removeRecord(state, collection, id) {
  const next = { ...state, [collection]: state[collection].filter((r) => r.id !== id) }
  if (collection === 'contacts') {
    next.projects = next.projects.map((p) => ({
      ...p,
      contactId: p.contactId === id ? '' : p.contactId,
      members: (p.members || []).map((m) => (m.contactId === id ? { ...m, contactId: '' } : m)),
    }))
  }
  if (collection === 'companies') {
    next.contacts = next.contacts.map((c) => (c.companyId === id ? { ...c, companyId: '' } : c))
    next.activities = next.activities.filter((a) => a.companyId !== id || a.projectId)
    next.tasks = next.tasks.filter((t) => t.companyId !== id)
    next.leads = next.leads.filter((l) => l.companyId !== id)
    next.projects = next.projects.map((p) => {
      const members = (p.members || []).filter((m) => m.companyId !== id)
      return members.length === (p.members || []).length ? p : { ...p, members, ...(members.length === 0 && { client: '', contactId: '', companyId: '' }) }
    })
  }
  if (collection === 'team') {
    const unown = (r) => (r.ownerId === id ? { ...r, ownerId: '' } : r)
    next.companies = next.companies.map(unown)
    next.leads = next.leads.map(unown)
    next.tasks = next.tasks.map(unown)
  }
  if (collection === 'projects') {
    next.docs = next.docs.filter((d) => d.projectId !== id)
    next.activities = next.activities.filter((a) => a.projectId !== id)
    next.selections = next.selections.filter((s) => s.projectId !== id)
    next.quotations = next.quotations.filter((q) => q.projectId !== id)
    next.tasks = next.tasks.filter((t) => t.projectId !== id)
    next.leads = next.leads.map((l) => (l.projectId === id ? { ...l, projectId: '' } : l))
  }
  if (collection === 'selections') {
    next.quotations = next.quotations.map((q) => ({ ...q, items: (q.items || []).filter((i) => i.selectionId !== id) }))
  }
  return next
}

function saveRecord(state, collection, record) {
  const list = state[collection]
  const old = list.find((r) => r.id === record.id)
  const exists = Boolean(old)
  // The project form edits the first contact row through companyId / contactId.
  if (collection === 'projects' && !('members' in record) && ('companyId' in record || 'contactId' in record)) {
    const members = [...(old?.members || [])]
    const first = { companyId: record.companyId ?? members[0]?.companyId ?? '', contactId: record.contactId ?? members[0]?.contactId ?? '' }
    if (first.companyId || first.contactId) members[0] = first
    else members.shift()
    record = { ...record, members }
  }
  if (collection === 'contacts' && record.companyId) {
    record = { ...record, company: state.companies.find((c) => c.id === record.companyId)?.name || record.company }
  }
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
      return sync(saveRecord(state, action.collection, action.record))
    case 'remove':
      return sync(removeRecord(state, action.collection, action.id))
    case 'replace':
      return migrate({ ...EMPTY, ...action.data })
    default:
      return state
  }
}

export function useStore() {
  const [data, dispatch] = useReducer(reducer, undefined, load)
  // Who is using this browser. Stamped on new activity entries; "My accounts" filters by it.
  const [userId, setUserIdState] = useState(() => localStorage.getItem(USER_KEY) || '')
  const currentUser = data.team.find((u) => u.id === userId) || null

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }, [data])

  return {
    data,
    // Returns the record's id, so a new record can be linked or opened right away.
    save: (collection, record) => {
      const isNewActivity = collection === 'activities' && !record.id
      const full = { id: newId(), ...(isNewActivity && currentUser && { userId: currentUser.id }), ...record }
      dispatch({ type: 'save', collection, record: full })
      return full.id
    },
    remove: (collection, id) => dispatch({ type: 'remove', collection, id }),
    replace: (newData) => dispatch({ type: 'replace', data: newData }),
    log: (projectId, type, text) => {
      dispatch({ type: 'save', collection: 'activities', record: { id: newId(), projectId, type, text, date: today(), userId: currentUser?.id || '' } })
    },
    currentUser,
    setCurrentUser: (id) => {
      localStorage.setItem(USER_KEY, id || '')
      setUserIdState(id || '')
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
  localStorage.setItem(BACKUP_KEY, today())
}

// Date of the last Export backup from this browser ('' if never).
export function lastBackup() {
  return localStorage.getItem(BACKUP_KEY) || ''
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
  const scentre = newId()
  const built = newId()
  const engineered = newId()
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
    companies: [
      { id: scentre, name: 'Scentre Group', accountType: 'Owner', status: 'Active', address: '85 Castlereagh St', city: 'Sydney', state: 'NSW', postcode: '2000', country: 'Australia', phone: '02 9358 7000', website: 'www.scentregroup.com', createdAt: now },
      { id: built, name: 'Built Pty Ltd', accountType: 'Main Contractor', status: 'Active', city: 'Sydney', state: 'NSW', country: 'Australia', createdAt: now },
      { id: engineered, name: 'Engineered Environments Pty Ltd', accountType: 'Consultant', status: 'Active', city: 'Sydney', state: 'NSW', country: 'Australia', createdAt: now },
    ],
    contacts: [
      { id: sarah, companyId: scentre, name: 'Sarah Nguyen', company: 'Scentre Group', title: 'Project Manager', role: 'Decision maker', main: 'Yes', email: 'sarah@example.com', phone: '0400 000 001', createdAt: now },
      { id: tom, companyId: built, name: 'Tom Reid', company: 'Built Pty Ltd', title: 'Estimator', role: 'Estimator', main: 'Yes', email: 'tom@example.com', phone: '0400 000 002', createdAt: now },
    ],
    projects: [
      { id: bondi, ref: 'TTA0160', name: 'Westfield Bondi Stage 2', client: 'Scentre Group', contactId: sarah, members: [{ companyId: scentre, contactId: sarah }, { companyId: engineered, contactId: '' }], status: 'Preparing', received: inDays(-6), due: inDays(3), value: 185000, nextAction: 'Finish technical proposal', nextDate: inDays(0), notes: '', country: 'Australia', projectType: 'New Construction', sector: 'Commercial Building', consultant: 'Engineered Environments', quarter: 'Q2', quarterYear: 2027, createdAt: now },
      { id: hospital, ref: 'TTA0152', name: 'Northern Hospital Plant Room', client: 'Built Pty Ltd', contactId: tom, members: [{ companyId: built, contactId: tom }], status: 'Submitted', received: inDays(-40), due: inDays(-20), value: 92000, nextAction: '', nextDate: '', notes: 'Sent preliminary pricing only, full quote once drawings are final.', createdAt: now },
      { id: school, ref: 'TTA0149', name: 'Parramatta School Upgrade', client: 'Built Pty Ltd', contactId: tom, members: [{ companyId: built, contactId: tom }], status: 'Negotiating', received: inDays(-60), due: inDays(-45), value: 64000, nextAction: 'Resend commercial proposal Rev 1', nextDate: inDays(-2), notes: '', createdAt: now },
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
    leads: [
      { id: newId(), name: 'Westfield Chatswood cooling tower replacement', companyId: scentre, contactId: sarah, stage: 'Qualified', value: 240000, probability: 50, expectedDate: inDays(45), notes: 'Sarah mentioned it over coffee; budget approved for next year.', createdAt: now },
      { id: newId(), name: 'Built: Liverpool Hospital stage 3', companyId: built, contactId: tom, stage: 'Expecting RFQ', value: 120000, probability: 70, expectedDate: inDays(10), createdAt: now },
    ],
    tasks: [
      { id: newId(), companyId: scentre, text: 'Book a catch-up about their 2027 projects', dueDate: inDays(5), done: false, createdAt: now },
      { id: newId(), companyId: built, text: 'Send Tom our updated product catalogue', dueDate: inDays(-1), done: false, createdAt: now },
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
      { id: newId(), companyId: scentre, contactId: sarah, type: 'Meeting', date: inDays(-10), text: 'Coffee with Sarah: two more centre upgrades planned for next year.', createdAt: now },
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
