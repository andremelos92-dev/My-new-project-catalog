import { useState } from 'react'
import { activityFields, docFields, nextActionFields } from '../forms.js'
import { alerts, byNewest, daysUntil, docProgress, money, nameOf, projectTitle, relDays, shortDate, slug, urgency } from '../format.js'
import { DOC_STATUSES, STATUSES, navigate, today, useMarkSent, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { CreateButton, DataTable, Empty, Modal, Panel, RecordActions, RecordForm } from './ui.jsx'

export function Facts({ items }) {
  const shown = items.filter(([, value]) => value)
  if (shown.length === 0) return null
  return (
    <dl className="facts">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function StatusBadge({ status }) {
  return <span className={`badge status-${slug(status)}`}>{status}</span>
}

const ALERT_ICONS = { overdue: 'alert', today: 'alert', soon: 'clock', info: 'check' }

export function AlertList({ items }) {
  if (items.length === 0) return null
  return (
    <ul className="alerts">
      {items.map((a) => (
        <li key={a.text} className={`alert-line ${a.level}`}>
          <Icon name={ALERT_ICONS[a.level]} size={13} />
          {a.text}
        </li>
      ))}
    </ul>
  )
}

export function FileLocation({ location }) {
  if (!location) return null
  if (/^https?:\/\//.test(location)) {
    return (
      <a href={location} target="_blank" rel="noopener" className="file-link" onClick={(e) => e.stopPropagation()}>
        <Icon name="link" size={12} /> Open file
      </a>
    )
  }
  return (
    <button
      className="link file-link"
      title={`Copy path: ${location}`}
      onClick={(e) => {
        e.stopPropagation()
        navigator.clipboard?.writeText(location)
      }}
    >
      <Icon name="file" size={12} /> Copy path
    </button>
  )
}

// The checklist of documents that go out for a project (RFQ form, proposals, quotes...).
export function DocList({ projectId }) {
  const { data, save, remove } = useStoreContext()
  const markSent = useMarkSent()
  const docs = data.docs.filter((d) => d.projectId === projectId)

  return (
    <Panel
      title="Documents"
      icon="file"
      flush
      toolbar={
        <CreateButton
          small
          label="Add document"
          fields={docFields()}
          onCreate={(values) => save('docs', { ...values, projectId })}
        />
      }
    >
      {docs.length === 0 ? (
        <Empty>No documents yet. Add the RFQ form, proposals or quotes you need to send.</Empty>
      ) : (
        <table className="table doc-table">
          <thead>
            <tr>
              <th>Document</th>
              <th>Rev</th>
              <th>Last sent</th>
              <th>Status</th>
              <th className="actions-col" />
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id}>
                <td>
                  <span className="strong">{d.name}</span>
                  {d.location && (
                    <div>
                      <FileLocation location={d.location} />
                    </div>
                  )}
                  {d.notes && <div className="small doc-notes">{d.notes}</div>}
                </td>
                <td>{d.revision || '0'}</td>
                <td className="nowrap">{shortDate(d.sentDate)}</td>
                <td>
                  <select
                    className={`form-control form-control-sm status-select status-${slug(d.status)}`}
                    value={d.status}
                    aria-label={`Status of ${d.name}`}
                    onChange={(e) => save('docs', { id: d.id, status: e.target.value })}
                  >
                    {DOC_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td className="actions-col">
                  <div className="row-actions">
                    {d.status !== 'Sent' && (
                      <button className="btn btn-primary btn-xs" onClick={() => markSent(d)} title="Mark sent">
                        <Icon name="send" size={12} /> Mark sent
                      </button>
                    )}
                    <RecordActions
                      compact
                      title="Document"
                      fields={docFields()}
                      record={d}
                      onSave={(values) => save('docs', { id: d.id, ...values })}
                      onDelete={() => remove('docs', d.id)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}

// The one thing to do next on a project or a company, with a date so it shows up on the dashboard.
export function NextAction({ project, company }) {
  const { save } = useStoreContext()
  const record = project || company
  const collection = project ? 'projects' : 'companies'
  const [editing, setEditing] = useState(false)
  const has = record.nextAction || record.nextDate
  const n = record.nextDate ? daysUntil(record.nextDate) : null
  const level = n === null ? '' : n < 0 ? 'overdue' : n === 0 ? 'today' : ''

  function done() {
    const link = project ? { projectId: project.id } : { companyId: company.id }
    save('activities', { ...link, type: 'Note', date: today(), text: `Done: ${record.nextAction || 'next action'}.` })
    save(collection, { id: record.id, nextAction: '', nextDate: '' })
  }

  return (
    <Panel
      title="Next action"
      icon="clock"
      className={`next-action ${level}`}
      toolbar={
        <div className="btn-group">
          {has && (
            <button className="btn btn-success btn-xs" onClick={done}>
              <Icon name="check" size={12} /> Done
            </button>
          )}
          <button className="btn btn-default btn-xs" onClick={() => setEditing(true)}>
            {has ? 'Change' : 'Set next action'}
          </button>
        </div>
      }
    >
      {has ? (
        <p className="next-text">
          {record.nextAction || 'Next action'}
          {record.nextDate && (
            <span className="next-date">
              <Icon name="calendar" size={13} /> {shortDate(record.nextDate)} ({relDays(record.nextDate)})
            </span>
          )}
        </p>
      ) : (
        <Empty>Nothing planned. Set a follow-up so this {project ? 'project' : 'account'} doesn't go quiet.</Empty>
      )}
      {editing && (
        <Modal title="Next action" onClose={() => setEditing(false)}>
          <RecordForm
            fields={nextActionFields()}
            initial={has ? record : {}}
            onCancel={() => setEditing(false)}
            onSubmit={(values) => {
              save(collection, { id: record.id, ...values })
              setEditing(false)
            }}
          />
        </Modal>
      )}
    </Panel>
  )
}

// Timeline of what was sent, calls, emails, meetings and notes on a project.
export function ActivityLog({ projectId }) {
  const { data, save, remove } = useStoreContext()
  const [formKey, setFormKey] = useState(0)
  const activities = data.activities.filter((a) => a.projectId === projectId).sort(byNewest)
  return (
    <Panel title="History" icon="clock">
      <RecordForm
        inline
        key={formKey}
        fields={activityFields()}
        submitLabel="Log it"
        onSubmit={(values) => {
          save('activities', { ...values, projectId })
          setFormKey((k) => k + 1)
        }}
      />
      {activities.length === 0 ? <Empty>Nothing logged yet.</Empty> : <Timeline items={activities} onDelete={(id) => remove('activities', id)} />}
    </Panel>
  )
}

// Activity entries as a vertical timeline. With `showProject`, each entry links to its project
// (or to its company, for entries logged against a company).
export function Timeline({ items, onDelete, showProject }) {
  const { data } = useStoreContext()
  return (
    <ol className="timeline">
      {items.map((a) => {
        const project = showProject && data.projects.find((p) => p.id === a.projectId)
        const company = showProject && !a.projectId && data.companies.find((c) => c.id === a.companyId)
        const who = nameOf(data.team, a.userId)
        const contact = nameOf(data.contacts, a.contactId)
        return (
          <li key={a.id} className={`activity-${a.type.toLowerCase()}`}>
            <div className="timeline-meta">
              <span className={`badge activity-${a.type.toLowerCase()}`}>{a.type}</span>
              <span className="muted">{shortDate(a.date)}</span>
              {project && <a href={`#/projects/${project.id}`}>{projectTitle(project)}</a>}
              {company && <a href={`#/companies/${company.id}`}>{company.name}</a>}
              {(who || contact) && <span className="muted small">{[who, contact && `with ${contact}`].filter(Boolean).join(' ')}</span>}
              {onDelete && (
                <button className="link danger" onClick={() => window.confirm('Delete this entry?') && onDelete(a.id)}>
                  Delete
                </button>
              )}
            </div>
            <p className="timeline-text">{a.text}</p>
          </li>
        )
      })}
    </ol>
  )
}

export function ProjectTable({ projects, empty }) {
  const { data } = useStoreContext()
  const columns = [
    {
      key: 'ref',
      label: 'Ref',
      sort: (p) => p.ref || '',
      className: 'nowrap',
      render: (p) => <a href={`#/projects/${p.id}`} className="strong">{p.ref || '—'}</a>,
    },
    {
      key: 'name',
      label: 'Project',
      sort: (p) => p.name,
      render: (p) => (
        <>
          <a href={`#/projects/${p.id}`} className="strong">{p.name}</a>
          <div className="muted small">{[p.client, nameOf(data.contacts, p.contactId)].filter(Boolean).join(' · ')}</div>
        </>
      ),
    },
    { key: 'status', label: 'Status', sort: (p) => STATUSES.indexOf(p.status), render: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'next',
      label: "What's next",
      sort: (p) => urgency(p, data),
      render: (p) => {
        const first = alerts(p, data)[0]
        return first && <span className={`alert-text ${first.level}`}>{first.text}</span>
      },
    },
    { key: 'due', label: 'Due', sort: (p) => p.due || '', className: 'nowrap', render: (p) => shortDate(p.due) },
    { key: 'docs', label: 'Documents', render: (p) => <span className="muted small">{docProgress(data, p.id)}</span> },
    { key: 'value', label: 'Value', sort: (p) => p.value || 0, className: 'num', render: (p) => p.value > 0 && money(p.value) },
  ]
  return <DataTable columns={columns} rows={projects} onRowClick={(p) => navigate(`projects/${p.id}`)} empty={empty} />
}
