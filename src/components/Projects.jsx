import { useState } from 'react'
import { contactFields, projectFields } from '../forms.js'
import { alerts, isOpen, matches, money, nameOf, projectTitle, shortDate, slug, urgency } from '../format.js'
import { DEFAULT_DOCS, STATUSES, navigate, useStoreContext } from '../store.js'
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
  const contact = data.contacts.find((c) => c.id === project.contactId)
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

              <Panel
                title="Contact"
                flush
                toolbar={
                  !contact && (
                    <CreateButton
                      small
                      label="New contact"
                      fields={contactFields()}
                      initial={{ company: project.client }}
                      onCreate={(values) => save('projects', { id, contactId: save('contacts', values) })}
                    />
                  )
                }
              >
                {contact ? (
                  <div className="table-responsive">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Title</th>
                          <th>Company</th>
                          <th>Email</th>
                          <th>Contact No</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            <a href={`#/contacts/${contact.id}`}>{contact.name}</a>
                          </td>
                          <td>{contact.title || '-'}</td>
                          <td>{contact.company || '-'}</td>
                          <td>
                            {contact.email ? (
                              <a href={`mailto:${contact.email}?subject=${encodeURIComponent(projectTitle(project))}`}>
                                {contact.email}
                              </a>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td>{contact.phone ? <a href={`tel:${contact.phone}`}>{contact.phone}</a> : '-'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No contact yet. Add one, or pick an existing contact with Edit.</Empty>
                )}
              </Panel>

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
