import { useState } from 'react'
import { contactFields } from '../forms.js'
import { initials, isOpen, matches } from '../format.js'
import { navigate, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { Facts, ProjectTable } from './sections.jsx'
import { CreateButton, DataTable, Empty, PageHeader, Panel, RecordActions, SearchBox } from './ui.jsx'

export function ContactList() {
  const { data, save } = useStoreContext()
  const [query, setQuery] = useState('')
  const rows = data.contacts
    .filter((c) => matches(c, query, ['name', 'company', 'title', 'email', 'phone']))
    .sort((a, b) => a.name.localeCompare(b.name))
  const projectCount = (c) => data.projects.filter((p) => p.contactId === c.id || (p.members || []).some((m) => m.contactId === c.id)).length

  const columns = [
    {
      key: 'name',
      label: 'Name',
      sort: (c) => c.name,
      render: (c) => (
        <div className="name-cell">
          <span className="avatar avatar-sm">{initials(c.name)}</span>
          <div>
            <a href={`#/contacts/${c.id}`} className="strong">{c.name}</a>
            {c.title && <div className="muted small">{c.title}</div>}
          </div>
        </div>
      ),
    },
    {
      key: 'company',
      label: 'Company',
      sort: (c) => c.company || '',
      render: (c) =>
        c.companyId ? (
          <a href={`#/companies/${c.companyId}`} onClick={(e) => e.stopPropagation()}>
            {c.company}
          </a>
        ) : (
          c.company
        ),
    },
    {
      key: 'email',
      label: 'Email',
      sort: (c) => c.email || '',
      render: (c) => c.email && <a href={`mailto:${c.email}`} onClick={(e) => e.stopPropagation()}>{c.email}</a>,
    },
    { key: 'phone', label: 'Phone', className: 'nowrap', render: (c) => c.phone },
    { key: 'projects', label: 'Projects', sort: projectCount, className: 'num', render: (c) => projectCount(c) || '' },
  ]

  return (
    <>
      <PageHeader icon="users" title="Contacts" subtitle="Client contacts for every RFQ" crumbs={[['Contacts']]}>
        <CreateButton label="New contact" fields={contactFields(data)} onCreate={(v) => save('contacts', v)} />
      </PageHeader>
      <Panel
        title={`Contacts (${data.contacts.length})`}
        icon="users"
        flush
        toolbar={<SearchBox value={query} onChange={setQuery} placeholder="Search contacts" />}
      >
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(c) => navigate(`contacts/${c.id}`)}
          empty={query ? 'No contacts match.' : 'No contacts yet. Add your first one.'}
        />
      </Panel>
    </>
  )
}

export function ContactDetail({ id }) {
  const { data, save, remove } = useStoreContext()
  const contact = data.contacts.find((c) => c.id === id)
  if (!contact) {
    return (
      <>
        <PageHeader icon="users" title="Not found" crumbs={[['Contacts', '#/contacts'], ['Not found']]} />
        <Panel title="Contact">
          <Empty>
            This contact no longer exists. <a href="#/contacts">Back to contacts</a>
          </Empty>
        </Panel>
      </>
    )
  }
  const projects = data.projects.filter((p) => p.contactId === id || (p.members || []).some((m) => m.contactId === id))
  const open = projects.filter(isOpen).length

  return (
    <>
      <PageHeader
        icon="user"
        title={contact.name}
        subtitle={[contact.title, contact.company].filter(Boolean).join(' at ')}
        crumbs={[['Contacts', '#/contacts'], [contact.name]]}
      >
        <RecordActions
          title="Contact"
          fields={contactFields(data)}
          record={contact}
          onSave={(values) => save('contacts', { id, ...values })}
          onDelete={() => {
            remove('contacts', id)
            navigate('contacts')
          }}
        />
      </PageHeader>
      <div className="detail-grid reverse">
        <div className="stack">
          <Panel title="Profile" icon="user">
            <div className="profile">
              <div className="avatar avatar-lg">{initials(contact.name)}</div>
              <strong>{contact.name}</strong>
              <span className="muted">{[contact.title, contact.company].filter(Boolean).join(', ')}</span>
              <div className="profile-counts">
                <div>
                  <b>{projects.length}</b>
                  <span>Projects</span>
                </div>
                <div>
                  <b>{open}</b>
                  <span>Open</span>
                </div>
              </div>
            </div>
            <Facts
              items={[
                [
                  'Email',
                  contact.email && (
                    <a href={`mailto:${contact.email}`}>
                      <Icon name="mail" size={12} /> {contact.email}
                    </a>
                  ),
                ],
                [
                  'Phone',
                  contact.phone && (
                    <a href={`tel:${contact.phone}`}>
                      <Icon name="phone" size={12} /> {contact.phone}
                    </a>
                  ),
                ],
              ]}
            />
          </Panel>
        </div>
        <Panel title="Projects" icon="folder" flush>
          <ProjectTable projects={projects} empty="No projects with this contact." />
        </Panel>
      </div>
    </>
  )
}
