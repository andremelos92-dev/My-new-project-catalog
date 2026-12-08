import { useState } from 'react'
import { money, projectTitle, slug } from '../format.js'
import { STATUSES, useStoreContext } from '../store.js'
import { QUOTE_STATUSES, fmt, price, quotationFigures } from '../towers.js'
import { AccountReport } from './AccountReport.jsx'
import { Icon } from './icons.jsx'
import { DataTable, PageHeader, Panel } from './ui.jsx'

const monthOf = (date) => (date || '').slice(0, 7)
const monthLabel = (m) => (m ? new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'No date')

function downloadCsv(name, rows) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

// Reports like TruWise's Report menu: projects by month, and profit per quotation.
export function Reports() {
  const { data } = useStoreContext()
  const [tab, setTab] = useState('project')
  const [filter, setFilter] = useState({ from: '', to: '', status: '', company: '' })
  const set = (name) => (e) => setFilter((f) => ({ ...f, [name]: e.target.value }))
  const statuses = tab === 'project' ? STATUSES : QUOTE_STATUSES
  const inRange = (date) => (!filter.from || (date || '') >= filter.from) && (!filter.to || (date || '') <= filter.to)

  const projects = data.projects.filter(
    (p) => inRange(p.received) && (!filter.status || p.status === filter.status) && (!filter.company || p.client === filter.company),
  )
  const groups = Object.values(
    projects.reduce((acc, p) => {
      const key = `${monthOf(p.received)}|${p.status}`
      acc[key] ||= { id: key, month: monthOf(p.received), status: p.status, count: 0, amount: 0 }
      acc[key].count++
      acc[key].amount += Number(p.value) || 0
      return acc
    }, {}),
  ).sort((a, b) => b.month.localeCompare(a.month) || a.status.localeCompare(b.status))

  const quotes = data.quotations
    .filter((q) => inRange(q.date) && (!filter.status || (q.status || 'Open') === filter.status) && (!filter.company || q.company === filter.company))
    .map((q) => ({ ...q, project: data.projects.find((p) => p.id === q.projectId), f: quotationFigures(q, data.selections) }))
  const sum = (key) => quotes.reduce((t, q) => t + q.f[key], 0)
  const totalSelling = sum('net')
  const totalProfit = sum('profit')

  const companies = [...new Set([...data.projects.map((p) => p.client), ...data.quotations.map((q) => q.company)].filter(Boolean))].sort()

  const projectColumns = [
    { key: 'month', label: 'Date', render: (g) => monthLabel(g.month), sort: (g) => g.month, className: 'nowrap' },
    { key: 'status', label: 'Status', render: (g) => <span className={`badge status-${slug(g.status)}`}>{g.status}</span>, sort: (g) => g.status },
    { key: 'count', label: 'Total Count', render: (g) => g.count, sort: (g) => g.count, className: 'num' },
    { key: 'amount', label: 'Total Amount', render: (g) => money(g.amount), sort: (g) => g.amount, className: 'num' },
  ]

  const profitColumns = [
    { key: 'date', label: 'Date', render: (q) => q.date || '—', sort: (q) => q.date, className: 'nowrap' },
    {
      key: 'name',
      label: 'Quotation No',
      render: (q) => (q.project ? <a href={`#/projects/${q.project.id}`}>{q.name}</a> : q.name),
      sort: (q) => q.name,
    },
    { key: 'number', label: 'No', render: (q) => q.number || '—', className: 'nowrap' },
    { key: 'company', label: 'Company', render: (q) => q.company || '—', sort: (q) => q.company },
    { key: 'status', label: 'Status', render: (q) => <span className={`badge quote-${slug(q.status || 'Open')}`}>{q.status || 'Open'}</span> },
    { key: 'currency', label: 'Currency', render: (q) => q.currency || 'AUD' },
    { key: 'cost', label: 'Total Cost', render: (q) => price(q.f.cost), sort: (q) => q.f.cost, className: 'num' },
    { key: 'selling', label: 'Total Selling', render: (q) => price(q.f.net), sort: (q) => q.f.net, className: 'num' },
    {
      key: 'profit',
      label: 'Profit',
      render: (q) => <span className={q.f.profit < 0 ? 'text-danger' : 'text-success'}>{price(q.f.profit)}</span>,
      sort: (q) => q.f.profit,
      className: 'num',
    },
    { key: 'margin', label: 'Margin', render: (q) => `${fmt(q.f.margin, 1)} %`, sort: (q) => q.f.margin, className: 'num' },
  ]

  function exportCsv() {
    if (tab === 'project') {
      downloadCsv('project-report.csv', [['Date', 'Status', 'Total Count', 'Total Amount'], ...groups.map((g) => [monthLabel(g.month), g.status, g.count, g.amount])])
    } else {
      downloadCsv('profit-report.csv', [
        ['Date', 'Quotation No', 'No', 'Project', 'Company', 'Status', 'Currency', 'Total Cost', 'Total Selling', 'Profit', 'Margin %'],
        ...quotes.map((q) => [
          q.date,
          q.name,
          q.number,
          q.project ? projectTitle(q.project) : '',
          q.company,
          q.status || 'Open',
          q.currency || 'AUD',
          q.f.cost.toFixed(2),
          q.f.net.toFixed(2),
          q.f.profit.toFixed(2),
          q.f.margin.toFixed(1),
        ]),
      ])
    }
  }

  return (
    <>
      <PageHeader
        icon="trophy"
        title={{ project: 'Project Report', profit: 'Profit Report', account: 'Account Report' }[tab]}
        subtitle={tab === 'account' ? 'Every account: quoted, won, leads and last contact' : 'Filter by date, status and company, then export'}
        crumbs={[['Report']]}
      />
      <ul className="nav-tabs">
        {[
          ['project', 'Project Report'],
          ['profit', 'Profit Report'],
          ['account', 'Account Report'],
        ].map(([key, label]) => (
          <li key={key}>
            <button
              className={tab === key ? 'active' : undefined}
              onClick={() => {
                setTab(key)
                setFilter((f) => ({ ...f, status: '' }))
              }}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
      {tab === 'account' ? (
        <AccountReport downloadCsv={downloadCsv} />
      ) : (
      <>
      <Panel title="Search Filter" icon="search">
        <div className="filter-grid">
          <label>
            <span>From</span>
            <input type="date" className="form-control" value={filter.from} onChange={set('from')} />
          </label>
          <label>
            <span>To</span>
            <input type="date" className="form-control" value={filter.to} onChange={set('to')} />
          </label>
          <label>
            <span>Status</span>
            <select className="form-control" value={filter.status} onChange={set('status')}>
              <option value="">All</option>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Company</span>
            <select className="form-control" value={filter.company} onChange={set('company')}>
              <option value="">All</option>
              {companies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="btn-row filter-actions">
          <button className="btn btn-default" onClick={() => setFilter({ from: '', to: '', status: '', company: '' })}>
            Reset
          </button>
          <button className="btn btn-success" onClick={exportCsv}>
            <Icon name="download" size={14} />
            Export
          </button>
        </div>
      </Panel>
      {tab === 'project' ? (
        <Panel title={`Projects by month · ${projects.length} project${projects.length === 1 ? '' : 's'}, ${money(projects.reduce((t, p) => t + (Number(p.value) || 0), 0))}`} icon="folder" flush>
          <DataTable columns={projectColumns} rows={groups} empty="No projects match the filter." />
        </Panel>
      ) : (
        <Panel
          title={`Quotations · selling ${price(totalSelling)}, profit ${price(totalProfit)} (${fmt(totalSelling ? (totalProfit / totalSelling) * 100 : 0, 1)} %)`}
          icon="file"
          flush
        >
          <DataTable columns={profitColumns} rows={quotes} empty="No quotations match the filter." />
        </Panel>
      )}
      </>
      )}
    </>
  )
}
