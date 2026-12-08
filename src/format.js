import { CLOSED, today } from './store.js'

const moneyFormat = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
})

export function money(value) {
  return moneyFormat.format(Number(value) || 0)
}

export function shortDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: y === new Date().getFullYear() ? undefined : 'numeric',
  })
}

// Whole days from today until `iso` (negative when it is in the past).
export function daysUntil(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  const [ty, tm, td] = today().split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 864e5)
}

export function relDays(iso) {
  const n = daysUntil(iso)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

export function nameOf(list, id) {
  return list.find((r) => r.id === id)?.name ?? ''
}

export function matches(record, query, keys) {
  const q = query.trim().toLowerCase()
  return !q || keys.some((k) => String(record[k] ?? '').toLowerCase().includes(q))
}

export function isOpen(project) {
  return !CLOSED.includes(project.status)
}

export function byNewest(a, b) {
  return (b.date || b.createdAt).localeCompare(a.date || a.createdAt)
}

// "Needs update" -> "needs-update", for CSS class names.
export function slug(text) {
  return text.toLowerCase().replace(/\s+/g, '-')
}

export function docProgress(data, projectId) {
  const docs = data.docs.filter((d) => d.projectId === projectId)
  if (docs.length === 0) return ''
  const sent = docs.filter((d) => d.status === 'Sent').length
  const ready = docs.filter((d) => d.status === 'Ready').length
  return [sent && `${sent} sent`, ready && `${ready} ready`, `${docs.length} total`].filter(Boolean).join(' · ')
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

export function projectTitle(p) {
  return [p.ref, p.name].filter(Boolean).join(' · ')
}

export function lastActivity(data, projectId) {
  return data.activities.filter((a) => a.projectId === projectId).sort(byNewest)[0]
}

// How long after the last contact a submitted quote needs a follow-up.
export const FOLLOW_UP_DAYS = 7

const LEVELS = ['overdue', 'today', 'soon', 'info']

// Everything about a project that needs doing, most urgent first.
// Each item is { level: overdue|today|soon|info, text }.
export function alerts(project, data) {
  if (!isOpen(project)) return []
  const out = []
  const docs = data.docs.filter((d) => d.projectId === project.id)

  if (project.nextAction || project.nextDate) {
    const what = project.nextAction || 'Next action'
    if (!project.nextDate) out.push({ level: 'info', text: what })
    else {
      const n = daysUntil(project.nextDate)
      const level = n < 0 ? 'overdue' : n === 0 ? 'today' : n <= 3 ? 'soon' : 'info'
      out.push({ level, text: `${what} (${relDays(project.nextDate)})` })
    }
  }

  if (['New RFQ', 'Preparing'].includes(project.status) && project.due) {
    const n = daysUntil(project.due)
    if (n <= 7) {
      const level = n < 0 ? 'overdue' : n === 0 ? 'today' : 'soon'
      out.push({ level, text: n < 0 ? `Submission was due ${relDays(project.due)}` : `Submission due ${relDays(project.due)}` })
    }
  }

  for (const d of docs.filter((d) => d.status === 'Needs update')) {
    out.push({ level: 'today', text: `Update and resend ${d.name}` })
  }

  if (['Submitted', 'Negotiating'].includes(project.status)) {
    const last = lastActivity(data, project.id)
    const since = last ? -daysUntil(last.date) : null
    const planned = project.nextDate && daysUntil(project.nextDate) >= 0
    if (!planned && (since === null || since >= FOLLOW_UP_DAYS)) {
      out.push({
        level: 'soon',
        text: since === null ? 'Follow up with client' : `No contact for ${since} days, follow up with client`,
      })
    }
  }

  if (['New RFQ', 'Preparing'].includes(project.status) && docs.length > 0) {
    const ready = docs.filter((d) => ['Ready', 'Sent'].includes(d.status)).length
    if (ready < docs.length) out.push({ level: 'info', text: `${ready} of ${docs.length} documents ready` })
  }

  return out.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level))
}

// Lower is more urgent; projects with nothing to do sort last.
export function urgency(project, data) {
  const first = alerts(project, data)[0]
  return first ? LEVELS.indexOf(first.level) : LEVELS.length
}

// Projects that list this company in their Contact table.
export function companyProjects(data, companyId) {
  return data.projects.filter((p) => (p.members || []).some((m) => m.companyId === companyId))
}
