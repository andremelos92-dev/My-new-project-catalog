import { useState } from 'react'
import { companyStats, daysQuiet, isOpenLead, lastContact, money, nameOf, shortDate, weighted } from '../format.js'
import { ACCOUNT_TYPES, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { DataTable, Panel } from './ui.jsx'

const BUCKETS = [
  ['30', '30+ days', 30],
  ['60', '60+ days', 60],
  ['90', '90+ days', 90],
]

// One row per company: what we've quoted and won, open leads, and how long since we spoke.
// Then the same rolled up per owner, so a weekly review shows who is looking after what.
export function AccountReport({ downloadCsv }) {
  const { data } = useStoreContext()
  const [filter, setFilter] = useState({ ownerId: '', accountType: '', quiet: '' })
  const set = (name) => (e) => setFilter((f) => ({ ...f, [name]: e.target.value }))

  const rows = data.companies
    .map((c) => {
      const leads = data.leads.filter((l) => l.companyId === c.id && isOpenLead(l))
      return {
        ...c,
        owner: nameOf(data.team, c.ownerId),
        s: companyStats(data, c.id),
        leads: leads.length,
        leadValue: leads.reduce((t, l) => t + weighted(l), 0),
        last: lastContact(data, c.id),
        quiet: daysQuiet(data, c.id),
      }
    })
    .filter(
      (r) =>
        (!filter.ownerId || (filter.ownerId === 'none' ? !r.ownerId : r.ownerId === filter.ownerId)) &&
        (!filter.accountType || r.accountType === filter.accountType) &&
        (!filter.quiet || r.quiet === null || r.quiet >= Number(filter.quiet)),
    )
    .sort((a, b) => b.s.quoted - a.s.quoted)

  const owners = [...data.team.map((u) => ({ id: u.id, name: u.name })), { id: '', name: 'No owner' }]
    .map((o) => {
      const mine = rows.filter((r) => (r.ownerId || '') === o.id)
      const sum = (f) => mine.reduce((t, r) => t + f(r), 0)
      const won = sum((r) => r.s.won)
      const decided = won + sum((r) => r.s.lost)
      return {
        id: o.id || 'none',
        name: o.name,
        accounts: mine.length,
        quoted: sum((r) => r.s.quoted),
        pipeline: sum((r) => r.s.pipeline),
        wonValue: sum((r) => r.s.wonValue),
        winRate: decided ? Math.round((won / decided) * 100) : null,
        leadValue: sum((r) => r.leadValue),
        quiet: mine.filter((r) => r.quiet === null || r.quiet >= 30).length,
      }
    })
    .filter((o) => o.accounts > 0)

  const quietCount = (days) => rows.filter((r) => r.quiet !== null && r.quiet >= days).length
  const never = rows.filter((r) => r.quiet === null).length
  const pct = (v) => (v === null ? '-' : `${v}%`)

  const companyColumns = [
    { key: 'name', label: 'Company', sort: (r) => r.name, render: (r) => <a href={`#/companies/${r.id}`} className="strong">{r.name}</a> },
    { key: 'type', label: 'Type', sort: (r) => r.accountType || '', render: (r) => r.accountType || '-' },
    { key: 'owner', label: 'Owner', sort: (r) => r.owner, render: (r) => r.owner || '-' },
    { key: 'projects', label: 'Projects', className: 'num', sort: (r) => r.s.projects, render: (r) => r.s.projects },
    { key: 'quoted', label: 'Quoted', className: 'num', sort: (r) => r.s.quoted, render: (r) => money(r.s.quoted) },
    { key: 'pipeline', label: 'Open', className: 'num', sort: (r) => r.s.pipeline, render: (r) => money(r.s.pipeline) },
    { key: 'won', label: 'Won', className: 'num', sort: (r) => r.s.wonValue, render: (r) => money(r.s.wonValue) },
    { key: 'rate', label: 'Win rate', className: 'num', sort: (r) => r.s.winRate ?? -1, render: (r) => pct(r.s.winRate) },
    { key: 'leads', label: 'Leads (weighted)', className: 'num', sort: (r) => r.leadValue, render: (r) => (r.leads ? `${r.leads} · ${money(r.leadValue)}` : '-') },
    {
      key: 'last',
      label: 'Last contact',
      className: 'nowrap',
      sort: (r) => r.last,
      render: (r) =>
        r.last ? <span className={r.quiet >= 30 ? 'alert-text soon' : undefined}>{shortDate(r.last)} ({r.quiet}d)</span> : <span className="muted">Never</span>,
    },
  ]

  const ownerColumns = [
    { key: 'name', label: 'Owner', sort: (o) => o.name, render: (o) => <span className="strong">{o.name}</span> },
    { key: 'accounts', label: 'Accounts', className: 'num', sort: (o) => o.accounts, render: (o) => o.accounts },
    { key: 'quoted', label: 'Quoted', className: 'num', sort: (o) => o.quoted, render: (o) => money(o.quoted) },
    { key: 'pipeline', label: 'Open', className: 'num', sort: (o) => o.pipeline, render: (o) => money(o.pipeline) },
    { key: 'won', label: 'Won', className: 'num', sort: (o) => o.wonValue, render: (o) => money(o.wonValue) },
    { key: 'rate', label: 'Win rate', className: 'num', sort: (o) => o.winRate ?? -1, render: (o) => pct(o.winRate) },
    { key: 'leads', label: 'Leads (weighted)', className: 'num', sort: (o) => o.leadValue, render: (o) => money(o.leadValue) },
    { key: 'quiet', label: 'Quiet 30+ days', className: 'num', sort: (o) => o.quiet, render: (o) => o.quiet || '-' },
  ]

  function exportCsv() {
    downloadCsv('account-report.csv', [
      ['Company', 'Type', 'Owner', 'Projects', 'Quoted', 'Open', 'Won', 'Win rate %', 'Open leads', 'Weighted lead value', 'Last contact', 'Days since contact'],
      ...rows.map((r) => [
        r.name,
        r.accountType,
        r.owner,
        r.s.projects,
        r.s.quoted,
        r.s.pipeline,
        r.s.wonValue,
        r.s.winRate ?? '',
        r.leads,
        r.leadValue.toFixed(0),
        r.last,
        r.quiet ?? '',
      ]),
    ])
  }

  return (
    <>
      <Panel title="Search Filter" icon="search">
        <div className="filter-grid">
          <label>
            <span>Owner</span>
            <select className="form-control" value={filter.ownerId} onChange={set('ownerId')}>
              <option value="">All</option>
              {data.team.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
              <option value="none">No owner</option>
            </select>
          </label>
          <label>
            <span>Account Types</span>
            <select className="form-control" value={filter.accountType} onChange={set('accountType')}>
              <option value="">All</option>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            <span>No contact for</span>
            <select className="form-control" value={filter.quiet} onChange={set('quiet')}>
              <option value="">Any</option>
              {BUCKETS.map(([key, label, days]) => (
                <option key={key} value={days}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="btn-row filter-actions">
          <button className="btn btn-default" onClick={() => setFilter({ ownerId: '', accountType: '', quiet: '' })}>
            Reset
          </button>
          <button className="btn btn-success" onClick={exportCsv}>
            <Icon name="download" size={14} />
            Export
          </button>
        </div>
      </Panel>

      <div className="account-totals">
        {[
          ['Accounts', rows.length, 'in this view'],
          ['Never contacted', never, 'no activity logged'],
          ...BUCKETS.map(([, label, days]) => [`Quiet ${label}`, quietCount(days), 'since last contact']),
          ['Weighted leads', money(rows.reduce((t, r) => t + r.leadValue, 0)), 'open leads'],
        ].map(([label, value, note]) => (
          <div key={label} className="account-total">
            <span className="account-total-label">{label}</span>
            <span className="account-total-value">{value}</span>
            <span className="account-total-note">{note}</span>
          </div>
        ))}
      </div>

      <Panel title="By owner" icon="user" flush>
        <DataTable columns={ownerColumns} rows={owners} empty="No accounts match the filter." />
      </Panel>

      <Panel title={`By company · ${rows.length}`} icon="list" flush>
        <DataTable columns={companyColumns} rows={rows} empty="No accounts match the filter." />
      </Panel>
    </>
  )
}
