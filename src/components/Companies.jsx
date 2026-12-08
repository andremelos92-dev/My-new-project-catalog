import { useState } from 'react'
import { companyFields, contactFields } from '../forms.js'
import { companyProjects, projectTitle, slug } from '../format.js'
import { ACCOUNT_STATUSES, ACCOUNT_TYPES, navigate, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { StatusBadge } from './sections.jsx'
import { CreateButton, DataTable, Empty, PageHeader, Panel, RecordActions } from './ui.jsx'

const NO_FILTER = { name: '', status: '', accountType: '' }

const dateOf = (r) => (r.createdAt || '').slice(0, 10)

// ---------- Account > Company listing ----------

export function CompanyList() {
  const { data, save } = useStoreContext()
  const [draft, setDraft] = useState(NO_FILTER)
  const [filter, setFilter] = useState(NO_FILTER)
  const set = (name) => (e) => setDraft((f) => ({ ...f, [name]: e.target.value }))

  const rows = data.companies
    .filter(
      (c) =>
        (!filter.name || c.name.toLowerCase().includes(filter.name.trim().toLowerCase())) &&
        (!filter.status || (c.status || 'Active') === filter.status) &&
        (!filter.accountType || c.accountType === filter.accountType),
    )
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

  const columns = [
    { key: 'no', label: 'No', className: 'num', render: (c) => rows.indexOf(c) + 1 },
    {
      key: 'name',
      label: 'Name',
      sort: (c) => c.name,
      render: (c) => (
        <a href={`#/companies/${c.id}`} className="strong">
          {c.name}
        </a>
      ),
    },
    { key: 'type', label: 'Account Types', sort: (c) => c.accountType || '', render: (c) => c.accountType || '-' },
    { key: 'contacts', label: 'Contacts', className: 'num', render: (c) => data.contacts.filter((x) => x.companyId === c.id).length || '' },
    { key: 'projects', label: 'Projects', className: 'num', render: (c) => companyProjects(data, c.id).length || '' },
    { key: 'created', label: 'Created Date', className: 'nowrap', sort: dateOf, render: dateOf },
    { key: 'status', label: 'Status', sort: (c) => c.status || 'Active', render: (c) => <AccountStatus status={c.status} /> },
  ]

  return (
    <>
      <PageHeader icon="list" title="Company Listing" subtitle="This page is to manage your company" crumbs={[['Account'], ['Company Listing']]} />

      <Panel title="Search Filter" toolbar={<span className="status-dot" />}>
        <form
          className="filter-grid"
          onSubmit={(e) => {
            e.preventDefault()
            setFilter(draft)
          }}
        >
          <label>
            <span>Name</span>
            <input className="form-control" value={draft.name} onChange={set('name')} />
          </label>
          <label>
            <span>Status</span>
            <select className="form-control" value={draft.status} onChange={set('status')}>
              <option value="">All</option>
              {ACCOUNT_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Account Types</span>
            <select className="form-control" value={draft.accountType} onChange={set('accountType')}>
              <option value="">All</option>
              {ACCOUNT_TYPES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="filter-actions">
            <span />
            <div className="btn-row">
            <button type="submit" className="btn btn-primary">
              Search
            </button>
            <button
              type="button"
              className="btn btn-default"
              onClick={() => {
                setDraft(NO_FILTER)
                setFilter(NO_FILTER)
              }}
            >
              Reset
            </button>
            </div>
          </div>
        </form>
      </Panel>

      <Panel
        title={`Companies (${rows.length})`}
        icon="users"
        flush
        toolbar={
          <CreateButton
            small
            label="Add New"
            fields={companyFields()}
            onCreate={(values) => navigate(`companies/${save('companies', values)}`)}
          />
        }
      >
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(c) => navigate(`companies/${c.id}`)}
          empty={data.companies.length ? 'No companies match the filter.' : 'No companies yet. Add your first one with Add New.'}
        />
      </Panel>
    </>
  )
}

function AccountStatus({ status = 'Active' }) {
  return <span className={`badge badge-account-${slug(status)}`}>{status}</span>
}

// ---------- Company page: Company / Contact / Project tabs ----------

export function CompanyDetail({ id }) {
  const { data, save, remove } = useStoreContext()
  const [tab, setTab] = useState('company')
  const company = data.companies.find((c) => c.id === id)
  if (!company) {
    return (
      <>
        <PageHeader icon="list" title="Company" crumbs={[['Company Listing', '#/companies'], ['Not found']]} />
        <Panel title="Company">
          <Empty>
            This company no longer exists. <a href="#/companies">Back to companies</a>
          </Empty>
        </Panel>
      </>
    )
  }
  const contacts = data.contacts.filter((c) => c.companyId === id)
  const projects = companyProjects(data, id)

  const info = [
    ['Account Types', company.accountType],
    ['Company Account No', company.accountNo],
    ['Name', company.name],
    ['FaxNo', company.fax],
    ['Contact No.', company.phone],
    ['Website', company.website],
    ['Address', company.address],
    ['City', company.city],
    ['Postcode', company.postcode],
    ['State', company.state],
    ['Country', company.country],
    ['Status', company.status || 'Active'],
  ]

  return (
    <>
      <PageHeader icon="list" title="Company" crumbs={[['Company Listing', '#/companies'], ['Company']]}>
        <RecordActions
          title="Company"
          fields={companyFields()}
          record={company}
          onSave={(values) => save('companies', { id, ...values })}
          onDelete={() => {
            remove('companies', id)
            navigate('companies')
          }}
        />
      </PageHeader>

      <section className="panel tab-card">
        <ul className="nav-tabs project-tabs">
          {[
            ['company', 'Company'],
            ['contact', 'Contact', contacts.length],
            ['project', 'Project', projects.length],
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
          {tab === 'company' && (
            <>
              <p className="compulsory">* = Compulsory Field</p>
              <Panel title="Company Info" toolbar={<span className={`status-dot status-${slug(company.status || 'Active')}`} />}>
                <div className="company-logo">{company.name}</div>
                <dl className="info-grid">
                  {info.map(([label, value]) => (
                    <div key={label} className={label === 'Address' ? 'wide' : undefined}>
                      <dt>{label}</dt>
                      <dd>{value || '-'}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            </>
          )}

          {tab === 'contact' && <CompanyContacts company={company} contacts={contacts} />}

          {tab === 'project' && (
            <Panel title="Project" flush>
              <DataTable
                columns={[
                  {
                    key: 'name',
                    label: 'Name',
                    sort: projectTitle,
                    render: (p) => (
                      <a href={`#/projects/${p.id}`} className="strong">
                        {projectTitle(p)}
                      </a>
                    ),
                  },
                  { key: 'country', label: 'Country', render: (p) => p.country || '-' },
                  { key: 'type', label: 'Type', render: (p) => p.projectType || '-' },
                  { key: 'date', label: 'Date', className: 'nowrap', sort: (p) => p.received || '', render: (p) => p.received || '-' },
                  { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
                ]}
                rows={projects}
                onRowClick={(p) => navigate(`projects/${p.id}`)}
                empty="This company is not on any project yet. Add it from a project's Contact table."
              />
            </Panel>
          )}
        </div>
      </section>
    </>
  )
}

function CompanyContacts({ company, contacts }) {
  const { data, save, remove } = useStoreContext()
  const [openId, setOpenId] = useState(null)
  const open = contacts.find((c) => c.id === openId)
  return (
    <Panel
      title="Contact"
      flush
      toolbar={
        <CreateButton
          small
          label="Add New"
          fields={contactFields(data)}
          initial={{ companyId: company.id }}
          onCreate={(values) => save('contacts', values)}
        />
      }
    >
      <DataTable
        columns={[
          { key: 'no', label: 'No', className: 'num', render: (c) => contacts.indexOf(c) + 1 },
          { key: 'name', label: 'Name', sort: (c) => c.name, render: (c) => <span className="strong">{c.name}</span> },
          { key: 'title', label: 'Title', render: (c) => c.title || '-' },
          { key: 'phone', label: 'Contact No.', className: 'nowrap', render: (c) => c.phone || '-' },
          {
            key: 'email',
            label: 'Email',
            render: (c) =>
              c.email ? (
                <a href={`mailto:${c.email}`} onClick={(e) => e.stopPropagation()}>
                  {c.email}
                </a>
              ) : (
                '-'
              ),
          },
          { key: 'created', label: 'Created Date', className: 'nowrap', sort: dateOf, render: dateOf },
          { key: 'status', label: 'Status', render: (c) => <AccountStatus status={c.status} /> },
          {
            key: 'actions',
            label: '',
            render: (c) => (
              <span onClick={(e) => e.stopPropagation()}>
                <RecordActions
                  compact
                  title="Contact"
                  fields={contactFields(data)}
                  record={c}
                  onSave={(values) => save('contacts', { id: c.id, ...values })}
                  onDelete={() => remove('contacts', c.id)}
                />
              </span>
            ),
          },
        ]}
        rows={contacts}
        onRowClick={(c) => setOpenId(c.id)}
        empty="No contacts for this company yet. Add one with Add New."
      />
      {open && (
        <div className="contact-peek">
          <div className="contact-peek-hdr">
            <strong>Contact Info</strong>
            <button className="btn btn-default btn-xs" onClick={() => setOpenId(null)} aria-label="Close">
              <Icon name="x" size={12} />
            </button>
          </div>
          <dl className="info-grid">
            {[
              ['Company', company.name],
              ['Name', open.name],
              ['Title', open.title],
              ['Contact No.', open.phone],
              ['Email', open.email],
              ['Remarks', open.remarks],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value || '-'}</dd>
              </div>
            ))}
          </dl>
          <p className="small">
            <a href={`#/contacts/${open.id}`}>Open the full contact page</a>
          </p>
        </div>
      )}
    </Panel>
  )
}
