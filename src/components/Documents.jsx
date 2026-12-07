import { useState } from 'react'
import { isOpen, matches, projectTitle, shortDate, slug } from '../format.js'
import { DOC_STATUSES, navigate, useMarkSent, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { FileLocation } from './sections.jsx'
import { DataTable, PageHeader, Panel, SearchBox } from './ui.jsx'

// One register of every document across all projects, to see what still has to go out.
export function DocumentList() {
  const { data, save } = useStoreContext()
  const markSent = useMarkSent()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('outstanding')
  const projectOf = (d) => data.projects.find((p) => p.id === d.projectId)

  const rows = data.docs
    .map((d) => ({ ...d, project: projectOf(d) }))
    .filter((d) => d.project)
    .filter((d) =>
      status === 'outstanding' ? d.status !== 'Sent' && isOpen(d.project) : status === 'all' || d.status === status,
    )
    .filter((d) => matches({ ...d, ref: d.project.ref, projectName: d.project.name }, query, ['name', 'ref', 'projectName', 'notes']))
    // Documents to update and resend first, then grouped by project.
    .sort(
      (a, b) =>
        (b.status === 'Needs update') - (a.status === 'Needs update') ||
        projectTitle(a.project).localeCompare(projectTitle(b.project)),
    )

  const columns = [
    {
      key: 'name',
      label: 'Document',
      sort: (d) => d.name,
      render: (d) => (
        <>
          <span className="strong">{d.name}</span>
          {d.location && (
            <div>
              <FileLocation location={d.location} />
            </div>
          )}
        </>
      ),
    },
    {
      key: 'project',
      label: 'Project',
      sort: (d) => projectTitle(d.project),
      render: (d) => (
        <a href={`#/projects/${d.project.id}`} onClick={(e) => e.stopPropagation()}>
          {projectTitle(d.project)}
        </a>
      ),
    },
    { key: 'rev', label: 'Rev', sort: (d) => d.revision || '0', render: (d) => d.revision || '0' },
    { key: 'sent', label: 'Last sent', sort: (d) => d.sentDate || '', className: 'nowrap', render: (d) => shortDate(d.sentDate) },
    {
      key: 'status',
      label: 'Status',
      sort: (d) => DOC_STATUSES.indexOf(d.status),
      render: (d) => (
        <select
          className={`form-control form-control-sm status-select status-${slug(d.status)}`}
          value={d.status}
          aria-label={`Status of ${d.name}`}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => save('docs', { id: d.id, status: e.target.value })}
        >
          {DOC_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      label: '',
      className: 'actions-col',
      render: (d) =>
        d.status !== 'Sent' && (
          <button
            className="btn btn-primary btn-xs"
            onClick={(e) => {
              e.stopPropagation()
              markSent(d)
            }}
          >
            <Icon name="send" size={12} /> Mark sent
          </button>
        ),
    },
  ]

  const tabs = [['outstanding', 'Outstanding'], ...DOC_STATUSES.map((s) => [s, s]), ['all', 'All']]

  return (
    <>
      <PageHeader icon="file" title="Documents" subtitle="Every proposal, form and quote across projects" crumbs={[['Documents']]} />
      <ul className="nav-tabs">
        {tabs.map(([key, label]) => (
          <li key={key}>
            <button className={status === key ? 'active' : undefined} onClick={() => setStatus(key)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
      <Panel
        title="Document register"
        icon="file"
        flush
        toolbar={<SearchBox value={query} onChange={setQuery} placeholder="Search document or project" />}
      >
        <DataTable
          key={status}
          columns={columns}
          rows={rows}
          onRowClick={(d) => navigate(`projects/${d.project.id}`)}
          empty={status === 'outstanding' && !query ? 'Nothing outstanding. Every document has been sent.' : 'No documents match.'}
        />
      </Panel>
    </>
  )
}
