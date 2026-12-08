import { useState } from 'react'
import { leadFields } from '../forms.js'
import { dueLevel, isMine, isOpenLead, money, nameOf, relDays, shortDate, slug, weighted } from '../format.js'
import { DEFAULT_DOCS, LEAD_STAGES, OPEN_LEAD_STAGES, navigate, today, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { CreateButton, DataTable, PageHeader, Panel, RecordActions } from './ui.jsx'

// Turns a lead into a project (an RFQ), the same way New RFQ does, and links the two.
function useConvert() {
  const { save, log } = useStoreContext()
  return (lead) => {
    const projectId = save('projects', {
      name: lead.name,
      companyId: lead.companyId || '',
      contactId: lead.contactId || '',
      value: Number(lead.value) || 0,
      status: 'New RFQ',
      received: today(),
      notes: lead.notes || '',
    })
    for (const name of DEFAULT_DOCS) save('docs', { projectId, name, status: 'To do', revision: '0' })
    log(projectId, 'Note', 'RFQ received (from lead).')
    save('leads', { id: lead.id, stage: 'Converted', projectId })
    navigate(`projects/${projectId}`)
  }
}

function LeadTable({ leads, showCompany = true, empty }) {
  const { data, save, remove } = useStoreContext()
  const convert = useConvert()
  const columns = [
    {
      key: 'name',
      label: 'Lead',
      sort: (l) => l.name,
      render: (l) => (
        <>
          <span className="strong">{l.name}</span>
          {l.notes && <div className="muted small">{l.notes}</div>}
        </>
      ),
    },
    showCompany && {
      key: 'company',
      label: 'Company',
      sort: (l) => nameOf(data.companies, l.companyId),
      render: (l) => (l.companyId ? <a href={`#/companies/${l.companyId}`}>{nameOf(data.companies, l.companyId)}</a> : '-'),
    },
    { key: 'owner', label: 'Owner', sort: (l) => nameOf(data.team, l.ownerId), render: (l) => nameOf(data.team, l.ownerId) || '-' },
    { key: 'value', label: 'Value', className: 'num', sort: (l) => Number(l.value) || 0, render: (l) => money(l.value) },
    { key: 'prob', label: 'Chance', className: 'num', sort: (l) => Number(l.probability) || 0, render: (l) => `${Number(l.probability) || 0}%` },
    { key: 'weighted', label: 'Weighted', className: 'num', sort: weighted, render: (l) => money(weighted(l)) },
    {
      key: 'expected',
      label: 'RFQ expected',
      className: 'nowrap',
      sort: (l) => l.expectedDate || '9999',
      render: (l) =>
        l.expectedDate ? (
          <span className={isOpenLead(l) ? `alert-text ${dueLevel(l.expectedDate)}` : undefined}>
            {shortDate(l.expectedDate)}
            {isOpenLead(l) && <span className="muted small"> ({relDays(l.expectedDate)})</span>}
          </span>
        ) : (
          '-'
        ),
    },
    {
      key: 'stage',
      label: 'Stage',
      sort: (l) => LEAD_STAGES.indexOf(l.stage || 'Identified'),
      render: (l) =>
        l.stage === 'Converted' && l.projectId ? (
          <a href={`#/projects/${l.projectId}`} className="badge lead-converted">
            Converted · open RFQ
          </a>
        ) : (
          <select
            className={`form-control form-control-sm status-select lead-${slug(l.stage || 'Identified')}`}
            value={l.stage || 'Identified'}
            aria-label={`Stage of ${l.name}`}
            onChange={(e) => save('leads', { id: l.id, stage: e.target.value })}
          >
            {LEAD_STAGES.filter((s) => s !== 'Converted').map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ),
    },
    {
      key: 'actions',
      label: '',
      className: 'actions-col',
      render: (l) => (
        <div className="row-actions">
          {isOpenLead(l) && (
            <button
              className="btn btn-primary btn-xs"
              title="The RFQ has arrived: create the project"
              onClick={() => window.confirm(`Create an RFQ project from "${l.name}"?`) && convert(l)}
            >
              <Icon name="send" size={12} /> Convert to RFQ
            </button>
          )}
          <RecordActions
            compact
            title="Lead"
            fields={leadFields(data)}
            record={l}
            onSave={(values) => save('leads', { id: l.id, ...values })}
            onDelete={() => remove('leads', l.id)}
          />
        </div>
      ),
    },
  ].filter(Boolean)
  return <DataTable columns={columns} rows={leads} empty={empty} />
}

const sumBy = (list, f) => list.reduce((t, l) => t + f(l), 0)

export function LeadList() {
  const { data, save, currentUser } = useStoreContext()
  const [stage, setStage] = useState('open')
  const [onlyMine, setOnlyMine] = useState(false)
  const inStage = (l, s) => (s === 'open' ? isOpenLead(l) : s === 'all' || (l.stage || 'Identified') === s)
  const pool = data.leads.filter((l) => !onlyMine || isMine(l, currentUser))
  const rows = pool.filter((l) => inStage(l, stage)).sort((a, b) => (a.expectedDate || '9999').localeCompare(b.expectedDate || '9999'))
  const open = pool.filter(isOpenLead)
  const soon = open.filter((l) => l.expectedDate && dueLevel(l.expectedDate) !== 'info')

  return (
    <>
      <PageHeader icon="layers" title="Leads" subtitle="Work you expect before the RFQ arrives" crumbs={[['Leads']]}>
        <CreateButton
          label="New lead"
          fields={leadFields(data)}
          initial={{ ownerId: currentUser?.id || '' }}
          onCreate={(values) => save('leads', values)}
        />
      </PageHeader>

      <div className="account-totals lead-totals">
        {[
          ['Open leads', open.length, `${soon.length} expected within 3 days or overdue`],
          ['Estimated value', money(sumBy(open, (l) => Number(l.value) || 0)), 'open leads'],
          ['Weighted value', money(sumBy(open, weighted)), 'value × chance of winning'],
          ['Converted', pool.filter((l) => l.stage === 'Converted').length, 'became RFQs'],
        ].map(([label, value, note]) => (
          <div key={label} className="account-total">
            <span className="account-total-label">{label}</span>
            <span className="account-total-value">{value}</span>
            <span className="account-total-note">{note}</span>
          </div>
        ))}
      </div>

      <ul className="nav-tabs">
        {[['open', 'All open'], ...OPEN_LEAD_STAGES.map((s) => [s, s]), ['Converted', 'Converted'], ['Dropped', 'Dropped'], ['all', 'Everything']].map(
          ([key, label]) => (
            <li key={key}>
              <button className={stage === key ? 'active' : undefined} onClick={() => setStage(key)}>
                {label}
                <span className="tab-count">{pool.filter((l) => inStage(l, key)).length}</span>
              </button>
            </li>
          ),
        )}
      </ul>

      <Panel
        title={`${rows.length} lead${rows.length === 1 ? '' : 's'}`}
        icon="layers"
        flush
        toolbar={
          currentUser && (
            <button className={`btn btn-xs ${onlyMine ? 'btn-primary' : 'btn-default'}`} onClick={() => setOnlyMine((m) => !m)}>
              <Icon name="user" size={12} /> My leads
            </button>
          )
        }
      >
        <LeadTable leads={rows} empty={data.leads.length ? 'No leads in this stage.' : 'No leads yet. Add work you hear about before the RFQ arrives.'} />
      </Panel>
    </>
  )
}

// The Leads tab on a company page.
export function CompanyLeads({ company }) {
  const { data, save, currentUser } = useStoreContext()
  const leads = data.leads
    .filter((l) => l.companyId === company.id)
    .sort((a, b) => Number(isOpenLead(b)) - Number(isOpenLead(a)) || (a.expectedDate || '9999').localeCompare(b.expectedDate || '9999'))
  return (
    <Panel
      title="Leads"
      icon="layers"
      flush
      toolbar={
        <CreateButton
          small
          label="New lead"
          fields={leadFields(data)}
          initial={{ companyId: company.id, ownerId: company.ownerId || currentUser?.id || '' }}
          onCreate={(values) => save('leads', values)}
        />
      }
    >
      <LeadTable leads={leads} showCompany={false} empty="No leads for this company. Add work you hear about before the RFQ arrives." />
    </Panel>
  )
}
