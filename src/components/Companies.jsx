import { useState } from 'react'
import { companyActivityFields, companyFields, contactFields } from '../forms.js'
import {
  QUIET_DAYS,
  companyActivities,
  companyProjects,
  companyStats,
  daysQuiet,
  dueLevel,
  isOpenLead,
  lastContact,
  money,
  nameOf,
  nextTask,
  projectTitle,
  relDays,
  shortDate,
  slug,
} from '../format.js'
import { ACCOUNT_STATUSES, ACCOUNT_TYPES, navigate, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { CompanyLeads } from './Leads.jsx'
import { StatusBadge, Timeline } from './sections.jsx'
import { TaskPanel } from './Tasks.jsx'
import { CreateButton, DataTable, Empty, PageHeader, Panel, RecordActions, RecordForm } from './ui.jsx'

const NO_FILTER = { name: '', status: '', accountType: '', ownerId: '' }

// ---------- Account > Company listing ----------

export function CompanyList() {
  const { data, save, currentUser } = useStoreContext()
  const [draft, setDraft] = useState(NO_FILTER)
  const [filter, setFilter] = useState(NO_FILTER)
  const set = (name) => (e) => setDraft((f) => ({ ...f, [name]: e.target.value }))
  const mine = Boolean(currentUser) && filter.ownerId === currentUser.id

  const rows = data.companies
    .filter(
      (c) =>
        (!filter.name || c.name.toLowerCase().includes(filter.name.trim().toLowerCase())) &&
        (!filter.status || (c.status || 'Active') === filter.status) &&
        (!filter.accountType || c.accountType === filter.accountType) &&
        (!filter.ownerId || (filter.ownerId === 'none' ? !c.ownerId : c.ownerId === filter.ownerId)),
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
    { key: 'owner', label: 'Owner', sort: (c) => nameOf(data.team, c.ownerId), render: (c) => nameOf(data.team, c.ownerId) || '-' },
    { key: 'contacts', label: 'Contacts', className: 'num', render: (c) => data.contacts.filter((x) => x.companyId === c.id).length || '' },
    { key: 'projects', label: 'Projects', className: 'num', render: (c) => companyProjects(data, c.id).length || '' },
    {
      key: 'last',
      label: 'Last contact',
      className: 'nowrap',
      sort: (c) => lastContact(data, c.id),
      render: (c) => <LastContact data={data} company={c} />,
    },
    {
      key: 'next',
      label: 'Next follow-up',
      sort: (c) => nextTask(data, c.id)?.dueDate || '9999',
      render: (c) => {
        const t = nextTask(data, c.id)
        return t ? (
          <span className={`alert-text ${dueLevel(t.dueDate)}`}>
            {t.text}
            {t.dueDate && ` (${relDays(t.dueDate)})`}
          </span>
        ) : (
          '-'
        )
      },
    },
    { key: 'status', label: 'Status', sort: (c) => c.status || 'Active', render: (c) => <AccountStatus status={c.status} /> },
  ]

  function toggleMine() {
    const next = { ...filter, ownerId: mine ? '' : currentUser.id }
    setDraft(next)
    setFilter(next)
  }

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
          <label>
            <span>Owner</span>
            <select className="form-control" value={draft.ownerId} onChange={set('ownerId')}>
              <option value="">All</option>
              {data.team.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
              <option value="none">No owner</option>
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
          <div className="btn-row">
            {currentUser && (
              <button className={`btn btn-xs ${mine ? 'btn-primary' : 'btn-default'}`} onClick={toggleMine}>
                <Icon name="user" size={12} /> My accounts
              </button>
            )}
            <CreateButton
              small
              label="Add New"
              fields={companyFields(data)}
              initial={currentUser ? { ownerId: currentUser.id } : undefined}
              onCreate={(values) => navigate(`companies/${save('companies', values)}`)}
            />
          </div>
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

// Last contact date, flagged when the account has gone quiet.
function LastContact({ data, company }) {
  const last = lastContact(data, company.id)
  if (!last) return <span className="muted">Never</span>
  const quiet = daysQuiet(data, company.id) >= QUIET_DAYS
  return (
    <span className={quiet ? 'alert-text soon' : undefined} title={quiet ? `No contact for ${QUIET_DAYS}+ days` : undefined}>
      {shortDate(last)}
    </span>
  )
}

// ---------- Company page: Company / Contact / Project / Activity tabs ----------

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
  const activities = companyActivities(data, id)
  const openLeads = data.leads.filter((l) => l.companyId === id && isOpenLead(l)).length

  const info = [
    ['Account Types', company.accountType],
    ['Account owner', nameOf(data.team, company.ownerId)],
    ['Company Account No', company.accountNo],
    ['Name', company.name],
    ['FaxNo', company.fax],
    ['Contact No.', company.phone],
    ['Website', company.website],
    ['Main contact', contacts.find((c) => c.main === 'Yes')?.name],
    ['Status', company.status || 'Active'],
    ['Address', company.address],
    ['City', company.city],
    ['Postcode', company.postcode],
    ['State', company.state],
    ['Country', company.country],
  ]

  return (
    <>
      <PageHeader icon="list" title="Company" crumbs={[['Company Listing', '#/companies'], ['Company']]}>
        <RecordActions
          title="Company"
          fields={companyFields(data)}
          record={company}
          onSave={(values) => save('companies', { id, ...values })}
          onDelete={() => {
            remove('companies', id)
            navigate('companies')
          }}
        />
      </PageHeader>

      <AccountTotals company={company} />

      <section className="panel tab-card">
        <ul className="nav-tabs project-tabs">
          {[
            ['company', 'Company'],
            ['contact', 'Contact', contacts.length],
            ['project', 'Project', projects.length],
            ['leads', 'Leads', openLeads],
            ['activity', 'Activity', activities.length],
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
              <TaskPanel companyId={company.id} />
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
                  { key: 'value', label: 'Value', className: 'num', sort: (p) => p.value || 0, render: (p) => (p.value > 0 ? money(p.value) : '-') },
                  { key: 'status', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
                ]}
                rows={projects}
                onRowClick={(p) => navigate(`projects/${p.id}`)}
                empty="This company is not on any project yet. Add it from a project's Contact table."
              />
            </Panel>
          )}

          {tab === 'leads' && <CompanyLeads company={company} />}

          {tab === 'activity' && <CompanyActivity company={company} contacts={contacts} activities={activities} />}
        </div>
      </section>
    </>
  )
}

// Totals across the company's projects, plus when we last spoke to them.
function AccountTotals({ company }) {
  const { data } = useStoreContext()
  const s = companyStats(data, company.id)
  const last = lastContact(data, company.id)
  const quiet = daysQuiet(data, company.id)
  const plural = (n) => `${n} project${n === 1 ? '' : 's'}`
  const items = [
    ['Projects', s.projects, s.open ? `${s.open} open` : 'none open'],
    ['Total quoted', money(s.quoted), s.pipeline ? `${money(s.pipeline)} still open` : ''],
    ['Won', money(s.wonValue), plural(s.won)],
    ['Lost', money(s.lostValue), plural(s.lost)],
    ['Win rate', s.winRate === null ? '-' : `${s.winRate}%`, s.won + s.lost ? `of ${s.won + s.lost} decided` : 'nothing decided yet'],
    ['Last contact', last ? shortDate(last) : 'Never', last ? relDays(last) : 'log a call or meeting'],
  ]
  const isQuiet = quiet === null || quiet >= QUIET_DAYS
  return (
    <div className="account-totals">
      {items.map(([label, value, note]) => (
        <div key={label} className={label === 'Last contact' && isQuiet ? 'account-total quiet' : 'account-total'}>
          <span className="account-total-label">{label}</span>
          <span className="account-total-value">{value}</span>
          {note && <span className="account-total-note">{note}</span>}
        </div>
      ))}
    </div>
  )
}

// Calls, meetings, emails and notes with the company, plus everything logged on its projects.
function CompanyActivity({ company, contacts, activities }) {
  const { save, remove } = useStoreContext()
  const [formKey, setFormKey] = useState(0)
  return (
    <Panel title="Activity" icon="clock">
      <RecordForm
        inline
        key={formKey}
        fields={companyActivityFields(contacts)}
        submitLabel="Log it"
        onSubmit={(values) => {
          save('activities', { ...values, companyId: company.id })
          setFormKey((k) => k + 1)
        }}
      />
      {activities.length === 0 ? (
        <Empty>Nothing logged yet. Log calls, meetings and emails here so the whole team can see them.</Empty>
      ) : (
        <Timeline items={activities} showProject onDelete={(entryId) => remove('activities', entryId)} />
      )}
    </Panel>
  )
}

function CompanyContacts({ company, contacts }) {
  const { data, save, remove } = useStoreContext()
  const [openId, setOpenId] = useState(null)
  const open = contacts.find((c) => c.id === openId)
  // Only one main contact per company: picking a new one clears the old.
  const saveContact = (values) => {
    const savedId = save('contacts', values)
    if (values.main === 'Yes') {
      contacts.filter((c) => c.main === 'Yes' && c.id !== savedId).forEach((c) => save('contacts', { id: c.id, main: '' }))
    }
  }
  return (
    <Panel
      title="Contact"
      flush
      toolbar={
        <CreateButton
          small
          label="Add New"
          fields={contactFields(data)}
          initial={{ companyId: company.id, main: contacts.length === 0 ? 'Yes' : '' }}
          onCreate={saveContact}
        />
      }
    >
      <DataTable
        columns={[
          { key: 'no', label: 'No', className: 'num', render: (c) => contacts.indexOf(c) + 1 },
          {
            key: 'name',
            label: 'Name',
            sort: (c) => c.name,
            render: (c) => (
              <>
                <span className="strong">{c.name}</span>
                {c.main === 'Yes' && <span className="badge badge-main">Main</span>}
              </>
            ),
          },
          { key: 'title', label: 'Title', render: (c) => c.title || '-' },
          { key: 'role', label: 'Role', sort: (c) => c.role || '', render: (c) => c.role || '-' },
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
                  onSave={(values) => saveContact({ id: c.id, ...values })}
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
              ['Role', open.role],
              ['Main contact', open.main === 'Yes' ? 'Yes' : 'No'],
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
