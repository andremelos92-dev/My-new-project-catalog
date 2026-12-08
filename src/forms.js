import { ACCOUNT_STATUSES, ACCOUNT_TYPES, ACTIVITY_TYPES, CONTACT_ROLES, DOC_STATUSES, LEAD_STAGES, PROJECT_TYPES, SECTORS, STATUSES, today } from './store.js'

const options = (list) => list.map((s) => ({ value: s, label: s }))

export const COUNTRIES = [
  'Australia', 'New Zealand', 'Singapore', 'Malaysia', 'Indonesia', 'Thailand', 'Vietnam', 'Philippines', 'Taiwan', 'China',
  'Hong Kong', 'Japan', 'South Korea', 'India', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'United Kingdom',
  'United States', 'Canada', 'Papua New Guinea', 'Fiji', 'New Caledonia',
]

export const STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']

export function teamOptions(data, empty) {
  return [{ value: '', label: empty }, ...[...data.team].sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ value: u.id, label: u.name }))]
}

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
    { name: 'companyId', label: 'Client company', type: 'select', options: companyOptions(data, 'No company') },
    { name: 'contactId', label: 'Client contact', type: 'select', options: pick(data.contacts, 'No contact') },
    { name: 'status', label: 'Status', type: 'select', default: STATUSES[0], options: options(STATUSES) },
    { name: 'value', label: 'Quote value ($)', type: 'number', default: 0 },
    { name: 'received', label: 'RFQ received', type: 'date', default: today() },
    { name: 'country', label: 'Country', default: 'Australia', suggestions: COUNTRIES },
    { name: 'projectType', label: 'Project type', type: 'select', default: PROJECT_TYPES[0], options: options(PROJECT_TYPES) },
    { name: 'sector', label: 'Sector', type: 'select', default: '', options: [{ value: '', label: '—' }, ...options(SECTORS)] },
    { name: 'biddingNumber', label: 'Bidding number' },
    { name: 'consultant', label: 'Consultant' },
    { name: 'quarter', label: 'Quarter', type: 'select', default: '', options: [{ value: '', label: '—' }, ...options(['Q1', 'Q2', 'Q3', 'Q4'])] },
    { name: 'quarterYear', label: 'Quarter year', type: 'number', placeholder: String(new Date().getFullYear()) },
    { name: 'due', label: 'Submission due', type: 'date' },
    { name: 'notes', label: 'Remarks', type: 'textarea' },
  ]
}

export function companyOptions(data, empty) {
  return [
    { value: '', label: empty },
    ...[...data.companies]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ value: c.id, label: c.accountType ? `${c.name} (${c.accountType})` : c.name })),
  ]
}

export function companyFields(data) {
  return [
    { name: 'accountType', label: 'Account Types *', type: 'select', default: 'Contractor', options: options(ACCOUNT_TYPES) },
    { name: 'ownerId', label: 'Account owner', type: 'select', options: teamOptions(data, 'No owner') },
    { name: 'accountNo', label: 'Company Account No' },
    { name: 'name', label: 'Name *', required: true, autoFocus: true, wide: true },
    { name: 'fax', label: 'FaxNo' },
    { name: 'phone', label: 'Contact No.', type: 'tel' },
    { name: 'address', label: 'Address', wide: true },
    { name: 'city', label: 'City' },
    { name: 'postcode', label: 'Postcode' },
    { name: 'state', label: 'State', suggestions: STATES },
    { name: 'country', label: 'Country', default: 'Australia', suggestions: COUNTRIES },
    { name: 'website', label: 'Website', placeholder: 'www.example.com' },
    { name: 'status', label: 'Status', type: 'select', default: ACCOUNT_STATUSES[0], options: options(ACCOUNT_STATUSES) },
  ]
}

export function contactFields(data) {
  return [
    { name: 'companyId', label: 'Company', type: 'select', options: companyOptions(data, 'No company') },
    { name: 'name', label: 'Name *', required: true, autoFocus: true },
    { name: 'title', label: 'Job title' },
    { name: 'role', label: 'Role', type: 'select', default: '', options: [{ value: '', label: '—' }, ...options(CONTACT_ROLES)] },
    { name: 'main', label: 'Main contact', type: 'select', default: '', options: [{ value: '', label: 'No' }, { value: 'Yes', label: 'Yes' }] },
    { name: 'phone', label: 'Contact No.', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'status', label: 'Status', type: 'select', default: ACCOUNT_STATUSES[0], options: options(ACCOUNT_STATUSES) },
    { name: 'remarks', label: 'Remarks', type: 'textarea' },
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

// Logging a call, meeting, email or note against a company, optionally with one of its contacts.
export function companyActivityFields(contacts) {
  return [
    { name: 'type', label: 'Type', type: 'select', default: 'Call', options: options(ACTIVITY_TYPES.filter((t) => t !== 'Sent')) },
    { name: 'date', label: 'Date', type: 'date', default: today(), required: true },
    { name: 'contactId', label: 'With', type: 'select', options: [{ value: '', label: '—' }, ...contacts.map((c) => ({ value: c.id, label: c.name }))] },
    { name: 'text', label: 'What happened?', type: 'textarea', required: true },
  ]
}

export function activityFields() {
  return [
    { name: 'type', label: 'Type', type: 'select', default: ACTIVITY_TYPES[0], options: options(ACTIVITY_TYPES) },
    { name: 'date', label: 'Date', type: 'date', default: today(), required: true },
    { name: 'text', label: 'What happened?', type: 'textarea', required: true },
  ]
}

export function leadFields(data) {
  return [
    { name: 'name', label: 'Lead', placeholder: 'Westfield Chatswood tower replacement', required: true, autoFocus: true, wide: true },
    { name: 'companyId', label: 'Company', type: 'select', options: companyOptions(data, 'No company') },
    { name: 'contactId', label: 'Contact', type: 'select', options: pick(data.contacts, 'No contact') },
    { name: 'ownerId', label: 'Owner', type: 'select', options: teamOptions(data, 'No owner') },
    { name: 'stage', label: 'Stage', type: 'select', default: LEAD_STAGES[0], options: options(LEAD_STAGES) },
    { name: 'value', label: 'Estimated value ($)', type: 'number', default: 0 },
    { name: 'probability', label: 'Chance of winning (%)', type: 'number', default: 25 },
    { name: 'expectedDate', label: 'RFQ expected by', type: 'date' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ]
}

export function taskFields(data) {
  return [
    { name: 'text', label: 'Task', placeholder: 'Call Sarah about the 2027 budget', required: true, autoFocus: true, wide: true },
    { name: 'dueDate', label: 'Due', type: 'date', default: today() },
    { name: 'ownerId', label: 'Owner', type: 'select', options: teamOptions(data, 'No owner') },
    { name: 'companyId', label: 'Company', type: 'select', options: companyOptions(data, 'No company') },
    {
      name: 'projectId',
      label: 'Project',
      type: 'select',
      options: [{ value: '', label: 'No project' }, ...data.projects.map((p) => ({ value: p.id, label: [p.ref, p.name].filter(Boolean).join(' · ') }))],
    },
  ]
}
