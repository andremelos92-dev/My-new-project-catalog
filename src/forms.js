import { ACTIVITY_TYPES, DOC_STATUSES, PROJECT_TYPES, SECTORS, STATUSES, today } from './store.js'

const options = (list) => list.map((s) => ({ value: s, label: s }))

const pick = (list, empty) => [
  { value: '', label: empty },
  ...[...list]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => ({ value: r.id, label: r.company ? `${r.name} (${r.company})` : r.name })),
]

export function projectFields(data) {
  return [
    { name: 'ref', label: 'Reference', placeholder: 'TTA0160', autoFocus: true },
    { name: 'name', label: 'Project', placeholder: 'Westfield Bondi Stage 2', required: true },
    { name: 'client', label: 'Client company' },
    { name: 'contactId', label: 'Client contact', type: 'select', options: pick(data.contacts, 'No contact') },
    { name: 'status', label: 'Status', type: 'select', default: STATUSES[0], options: options(STATUSES) },
    { name: 'value', label: 'Quote value ($)', type: 'number', default: 0 },
    { name: 'received', label: 'RFQ received', type: 'date', default: today() },
    { name: 'country', label: 'Country', default: 'Australia' },
    { name: 'projectType', label: 'Project type', type: 'select', default: PROJECT_TYPES[0], options: options(PROJECT_TYPES) },
    { name: 'sector', label: 'Sector', type: 'select', default: '', options: [{ value: '', label: '—' }, ...options(SECTORS)] },
    { name: 'biddingNumber', label: 'Bidding number' },
    { name: 'consultant', label: 'Consultant' },
    { name: 'quarter', label: 'Quarter', type: 'select', default: '', options: [{ value: '', label: '—' }, ...options(['Q1', 'Q2', 'Q3', 'Q4'])] },
    { name: 'quarterYear', label: 'Quarter year', type: 'number', placeholder: String(new Date().getFullYear()) },
    { name: 'due', label: 'Submission due', type: 'date' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
}

export function contactFields() {
  return [
    { name: 'name', label: 'Name', required: true, autoFocus: true },
    { name: 'company', label: 'Company' },
    { name: 'title', label: 'Job title' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'tel' },
  ]
}

export function docFields() {
  return [
    { name: 'name', label: 'Document', placeholder: 'Preliminary quotation', required: true, autoFocus: true },
    { name: 'status', label: 'Status', type: 'select', default: DOC_STATUSES[0], options: options(DOC_STATUSES) },
    { name: 'revision', label: 'Revision', default: '0' },
    { name: 'sentDate', label: 'Last sent', type: 'date' },
    { name: 'location', label: 'File location or link', placeholder: 'C:\\Quotes\\TTA0160\\... or https://...', wide: true },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
}

export function nextActionFields() {
  return [
    { name: 'nextAction', label: 'What needs to happen next?', placeholder: 'Follow up with Sarah on the quote', autoFocus: true, wide: true },
    { name: 'nextDate', label: 'By when', type: 'date', default: today() },
  ]
}

export function activityFields() {
  return [
    { name: 'type', label: 'Type', type: 'select', default: ACTIVITY_TYPES[0], options: options(ACTIVITY_TYPES) },
    { name: 'date', label: 'Date', type: 'date', default: today(), required: true },
    { name: 'text', label: 'What happened?', type: 'textarea', required: true },
  ]
}
