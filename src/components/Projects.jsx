import { useState } from 'react'
import { companyFields, contactFields, projectFields } from '../forms.js'
import { alerts, isOpen, matches, money, nameOf, projectTitle, shortDate, slug, urgency } from '../format.js'
import { DEFAULT_DOCS, STATUSES, navigate, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { ActivityLog, AlertList, DocList, NextAction, ProjectTable } from './sections.jsx'
import { QuotationTab, SelectionTab } from './Selections.jsx'
import { CreateButton, Empty, PageHeader, Panel, RecordActions, SearchBox } from './ui.jsx'

// Creates the project with the usual documents to fill in, then opens it.
export function NewProjectButton() {
  const { data, save, log } = useStoreContext()
  return (
    <CreateButton
      label="New RFQ"
      fields={projectFields(data)}
      onCreate={(values) => {
        const id = save('projects', values)
        for (const name of DEFAULT_DOCS) save('docs', { projectId: id, name, status: 'To do', revision: '0' })
        log(id, 'Note', 'RFQ received.')
        navigate(`projects/${id}`)
      }}
    />
  )
}

export function ProjectList() {
  const { data } = useStoreContext()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('open')
  const rows = data.projects
    .filter((p) => (status === 'open' ? isOpen(p) : status === 'all' || p.status === status))
    .filter((p) => matches({ ...p, contact: nameOf(data.contacts, p.contactId) }, query, ['ref', 'name', 'client', 'contact', 'notes']))
    .sort((a, b) => urgency(a, data) - urgency(b, data) || (b.received || '').localeCompare(a.received || ''))

  const count = (s) => data.projects.filter((p) => (s === 'open' ? isOpen(p) : s === 'all' || p.status === s)).length

  return (
    <>
      <PageHeader icon="folder" title="Projects" subtitle="Every RFQ from receipt to won or lost" crumbs={[['Projects']]}>
        <NewProjectButton />
      </PageHeader>
      <ul className="nav-tabs">
        {[
          ['open', 'All open'],
          ...STATUSES.map((s) => [s, s]),
          ['all', 'Everything'],
        ].map(([key, label]) => (
          <li key={key}>
            <button className={status === key ? 'active' : undefined} onClick={() => setStatus(key)}>
              {label}
              <span className="tab-count">{count(key)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Panel
        title={status === 'open' ? 'Open projects' : status === 'all' ? 'All projects' : status}
        icon="folder"
        flush
        toolbar={<SearchBox value={query} onChange={setQuery} placeholder="Search ref, project, client" />}
      >
        <ProjectTable
          key={status}
          projects={rows}
          empty={query || status !== 'open' ? 'No projects match.' : 'No open projects. Add an RFQ when one comes in.'}
        />
      </Panel>
    </>
  )
}

export function ProjectDetail({ id }) {
  const { data, save, remove } = useStoreContext()
  const [tab, setTab] = useState('project')
  const project = data.projects.find((p) => p.id === id)
  if (!project) {
    return (
      <>
        <PageHeader icon="folder" title="Not found" crumbs={[['Projects', '#/projects'], ['Not found']]} />
        <Panel title="Project">
          <Empty>
            This project no longer exists. <a href="#/projects">Back to projects</a>
          </Empty>
        </Panel>
      </>
    )
  }
  const todo = alerts(project, data).filter((a) => a.level !== 'info')

  const info = [
    ['Name', projectTitle(project)],
    ['Date', shortDate(project.received)],
    ['Country', project.country],
    ['Project Type', project.projectType],
    ['Sector', project.sector],
    ['Bidding Number', project.biddingNumber],
    ['Consultant', project.consultant],
    ['Quarter', project.quarter],
    ['QuarterYear', project.quarterYear],
    ['Client', project.client],
    ['Submission Due', shortDate(project.due)],
    ['Quote Value', project.value > 0 && money(project.value)],
    ['Status', project.status],
    ['Remarks', project.notes],
  ]

  return (
    <>
      <PageHeader icon="list" title="Project" crumbs={[['Project Listing', '#/projects'], ['Project']]}>
        <select
          className={`form-control status-select status-${slug(project.status)}`}
          value={project.status}
          aria-label="Status"
          onChange={(e) => save('projects', { id, status: e.target.value })}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <RecordActions
          title="Project"
          fields={projectFields(data)}
          record={project}
          onSave={(values) => save('projects', { id, ...values })}
          onDelete={() => {
            remove('projects', id)
            navigate('projects')
          }}
        />
      </PageHeader>

      <section className="panel tab-card">
        <ul className="nav-tabs project-tabs">
          {[
            ['project', 'Project'],
            ['selection', 'Selection', data.selections.filter((s) => s.projectId === id).length],
            ['quotation', 'Quotation', data.quotations.filter((q) => q.projectId === id).length],
          ].map(([key, label, count]) => (
            <li key={key}>
              <button className={tab === key ? 'active' : undefined} onClick={() => setTab(key)}>
                {label}
                {count > 0 && <span className="tab-count">{count}</span>}
              </button>
            </li>
          ))}
        </ul>

        <div className="tab-card-body">
          {tab === 'selection' && <SelectionTab project={project} />}
          {tab === 'quotation' && <QuotationTab project={project} />}
          {tab === 'project' && (
            <>
              <p className="compulsory">* = Compulsory Field</p>
              {todo.length > 0 && (
                <div className="callout callout-warning">
                  <AlertList items={todo} />
                </div>
              )}
              <Panel
                title={`Project Information${project.ref ? `: ${project.ref}` : ''}`}
                toolbar={<span className={`status-dot status-${slug(project.status)}`} title={project.status} />}
              >
                <dl className="info-grid">
                  {info.map(([label, value]) => (
                    <div key={label} className={label === 'Remarks' ? 'wide' : undefined}>
                      <dt>{label}</dt>
                      <dd>{value || '-'}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>

              <ProjectContacts project={project} />

              <div className="detail-grid">
                <div className="stack">
                  <NextAction project={project} />
                  <DocList projectId={id} />
                </div>
                <div className="stack">
                  <ActivityLog projectId={id} />
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  )
}

// ---------- Project > Contact table: one row per company (and its contact) ----------

function ProjectContacts({ project }) {
  const { data, save } = useStoreContext()
  const rows = project.members || []
  const setRows = (members) => save('projects', { id: project.id, members })
  const setRow = (index, changes) => setRows(rows.map((r, i) => (i === index ? { ...r, ...changes } : r)))
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Panel
      title="Contact"
      flush
      toolbar={
        <CreateButton
          small
          label="New company"
          fields={companyFields(data)}
          onCreate={(values) => setRows([...rows, { companyId: save('companies', values), contactId: '' }])}
        />
      }
    >
      <div className="table-responsive">
        <table className="table member-table">
          <thead>
            <tr>
              <th aria-label="Remove" />
              <th className="num">No</th>
              <th>Company</th>
              <th>Company Type</th>
              <th>Name</th>
              <th>Email</th>
              <th>Contact No.</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-cell">
                  Click 'Add Row' to insert new record
                </td>
              </tr>
            )}
            {rows.map((row, index) => {
              const company = data.companies.find((c) => c.id === row.companyId)
              const people = data.contacts.filter((c) => c.companyId === row.companyId)
              const contact = data.contacts.find((c) => c.id === row.contactId)
              return (
                <tr key={index}>
                  <td>
                    <button
                      className="btn btn-outline-danger btn-xs"
                      title="Remove this row"
                      onClick={() => setRows(rows.filter((_, i) => i !== index))}
                    >
                      <Icon name="trash" size={12} />
                    </button>
                  </td>
                  <td className="num">{index + 1}</td>
                  <td>
                    <select
                      className="form-control form-control-sm"
                      aria-label="Company"
                      value={row.companyId || ''}
                      onChange={(e) => setRow(index, { companyId: e.target.value, contactId: '' })}
                    >
                      <option value="">Select company</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {company && (
                      <a href={`#/companies/${company.id}`} className="small">
                        View company
                      </a>
                    )}
                  </td>
                  <td>{company?.accountType || '-'}</td>
                  <td>
                    <div className="member-contact">
                      <select
                        className="form-control form-control-sm"
                        aria-label="Contact"
                        value={row.contactId || ''}
                        disabled={!company}
                        onChange={(e) => setRow(index, { contactId: e.target.value })}
                      >
                        <option value="">{company ? (people.length ? 'Select contact' : 'No contacts yet') : 'Pick a company first'}</option>
                        {people.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {company && (
                        <CreateButton
                          small
                          label="New"
                          fields={contactFields(data)}
                          initial={{ companyId: company.id }}
                          onCreate={(values) => setRow(index, { contactId: save('contacts', values) })}
                        />
                      )}
                    </div>
                  </td>
                  <td>
                    {contact?.email ? (
                      <a href={`mailto:${contact.email}?subject=${encodeURIComponent(projectTitle(project))}`}>{contact.email}</a>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="nowrap">{contact?.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : '-'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="member-actions">
        <button className="btn btn-success btn-sm" onClick={() => setRows([...rows, { companyId: '', contactId: '' }])}>
          <Icon name="plus" size={12} />
          Add Row
        </button>
        <span className="muted small">The first row is the project's client.</span>
      </div>
    </Panel>
  )
}
