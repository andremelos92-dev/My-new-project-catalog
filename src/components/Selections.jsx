import { useRef, useState } from 'react'
import { projectTitle, slug } from '../format.js'
import { newId, today, useStoreContext } from '../store.js'
import {
  AIR_INTAKES,
  COMPONENT_GROUPS,
  COVERAGE_PERIODS,
  CURRENCIES,
  INCOTERMS,
  ISSUING_COMPANIES,
  ITEM_CATEGORIES,
  RFQ_CATEGORIES,
  RFQ_STATUSES,
  RFQ_STEPS,
  TAX_OPTIONS,
  TERMS,
  FLOW_TYPES,
  FLOW_UNITS,
  QUOTE_STATUSES,
  SERIES,
  defaultComponents,
  defaultServices,
  fmt,
  hrtTons,
  heatRejection,
  isDefault,
  nextSelectionCode,
  num,
  optionsFor,
  parseTables,
  price,
  pricing,
  searchModels,
  useTowerTables,
  quotationFigures,
  withDefaults,
} from '../towers.js'
import { Icon } from './icons.jsx'
import { DataTable, Empty, Modal, PageHeader, Panel, SearchBox } from './ui.jsx'

const conditions = (s) => `${fmt(s.inletTemp)}/ ${fmt(s.outletTemp)}/ ${fmt(s.wetBulb)} °C`

// ---------- Selection list (project tab and Quick Selection page) ----------

function SelectionTable({ selections, showProject, onOpen }) {
  const { data, save, remove } = useStoreContext()

  function duplicate(s) {
    const project = data.projects.find((p) => p.id === s.projectId)
    save('selections', { ...s, id: newId(), code: nextSelectionCode(project, data.selections), date: today(), createdAt: undefined })
  }

  const columns = [
    { key: 'no', label: 'No', render: (s) => selections.indexOf(s) + 1, className: 'num-col' },
    ...(showProject
      ? [
          { key: 'company', label: 'Company', render: (s) => projectOf(data, s)?.client || '—', sort: (s) => projectOf(data, s)?.client || '' },
          {
            key: 'project',
            label: 'Project',
            render: (s) => {
              const p = projectOf(data, s)
              return p ? (
                <a href={`#/projects/${p.id}`} title={projectTitle(p)} onClick={(e) => e.stopPropagation()}>
                  {p.ref || p.name}
                </a>
              ) : (
                <span className="muted">Quick selection</span>
              )
            },
            sort: (s) => (projectOf(data, s) ? projectTitle(projectOf(data, s)) : ''),
            className: 'nowrap',
          },
        ]
      : []),
    { key: 'code', label: 'Selection ID', render: (s) => <span className="strong">{s.code}</span>, sort: (s) => s.code, className: 'nowrap' },
    { key: 'model', label: 'Model Definition', render: (s) => s.model || '—', sort: (s) => s.model, className: 'nowrap' },
    { key: 'type', label: 'Flow Type', render: (s) => s.flowType || '—', sort: (s) => s.flowType, className: 'nowrap' },
    { key: 'hrt', label: 'HRT', render: (s) => fmt(hrtTons(s), 1), sort: hrtTons, className: 'num' },
    { key: 'cells', label: 'Cell Per Unit', render: (s) => s.cells, sort: (s) => num(s.cells), className: 'num' },
    { key: 'flow', label: 'Flow Rate', render: (s) => `${fmt(s.flowRate, 2)} l/s`, sort: (s) => num(s.flowRate), className: 'num' },
    { key: 'temps', label: 'Inlet/ Outlet/ Wet Bulb', render: conditions, className: 'nowrap' },
    { key: 'rfq', label: 'RFQStatus', render: (s) => (s.rfqs?.length || s.rfqStep > 0 ? RFQ_STEPS[s.rfqStep || 0] : '-'), className: 'nowrap' },
    {
      key: 'price',
      label: 'Selling Price',
      render: (s) => `${s.currency || 'AUD'} ${price(pricing(s).totalSelling)}`,
      sort: (s) => pricing(s).totalSelling,
      className: 'num nowrap',
    },
    {
      key: 'actions',
      label: 'Action',
      className: 'actions-col',
      render: (s) => (
        <div className="row-actions" onClick={(e) => e.stopPropagation()}>
          <div className="btn-group">
            <button className="btn btn-success btn-xs" title="Details" onClick={() => onOpen(s.id)}>
              <Icon name="file" size={12} />
            </button>
            <button className="btn btn-primary btn-xs" title="Duplicate" onClick={() => duplicate(s)}>
              <Icon name="copy" size={12} />
            </button>
            <button
              className="btn btn-outline-danger btn-xs"
              title="Delete"
              onClick={() => window.confirm(`Delete selection ${s.code}?`) && remove('selections', s.id)}
            >
              <Icon name="trash" size={12} />
            </button>
          </div>
        </div>
      ),
    },
  ]

  return <DataTable columns={columns} rows={selections} onRowClick={(s) => onOpen(s.id)} empty="No data available in table" />
}

const projectOf = (data, s) => data.projects.find((p) => p.id === s.projectId)

// Opening a selection's details is shared by both lists.
function useSelectionDrawers(project) {
  const { data } = useStoreContext()
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState(null)
  const open = data.selections.find((s) => s.id === openId)
  const drawers = (
    <>
      {adding && (
        <AddSelection
          project={project}
          onClose={() => setAdding(false)}
          onCreated={(id) => {
            setAdding(false)
            setOpenId(id)
          }}
        />
      )}
      {open && <SelectionDetails key={open.id} selection={open} onClose={() => setOpenId(null)} />}
    </>
  )
  return { add: () => setAdding(true), openSelection: setOpenId, drawers }
}

export function SelectionTab({ project }) {
  const { data } = useStoreContext()
  const { add, openSelection, drawers } = useSelectionDrawers(project)
  const selections = data.selections.filter((s) => s.projectId === project.id)
  return (
    <Panel
      title="Selection"
      icon="tower"
      flush
      toolbar={
        <button className="btn btn-success btn-xs" onClick={add}>
          <Icon name="plus" size={12} />
          Add New
        </button>
      }
    >
      <SelectionTable selections={selections} onOpen={openSelection} />
      {drawers}
    </Panel>
  )
}

export function QuickSelection() {
  const { data } = useStoreContext()
  const [query, setQuery] = useState('')
  const { add, openSelection, drawers } = useSelectionDrawers(null)
  const q = query.trim().toLowerCase()
  const rows = data.selections
    .filter((s) => {
      if (!q) return true
      const p = projectOf(data, s)
      return [s.code, s.model, s.flowType, p && projectTitle(p), p?.client].some((v) => String(v || '').toLowerCase().includes(q))
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

  return (
    <>
      <PageHeader icon="tower" title="Quick Selection" subtitle="Cooling tower selections across all projects" crumbs={[['Quick Selection']]}>
        <button className="btn btn-success" onClick={add}>
          <Icon name="plus" size={14} />
          Add New
        </button>
      </PageHeader>
      <Panel title="Selection" icon="tower" flush toolbar={<SearchBox value={query} onChange={setQuery} placeholder="Search model, selection, project" />}>
        <SelectionTable selections={rows} showProject onOpen={openSelection} />
      </Panel>
      <PerformanceTables />
      {drawers}
    </>
  )
}

// ---------- Add Selection: design conditions, search, pick a model ----------

function AddSelection({ project, onClose, onCreated }) {
  const { data, save } = useStoreContext()
  const { tables } = useTowerTables()
  const [f, setF] = useState({
    projectId: project?.id || '',
    flowType: '',
    series: '',
    flowRate: '',
    flowUnit: 'l/s',
    inletTemp: '',
    outletTemp: '',
    wetBulb: '',
    cells: '1',
    airIntakes: '1',
    ctiCertified: '',
  })
  const [search, setSearch] = useState(null)
  const [manualModel, setManualModel] = useState('')
  const set = (name) => (e) => setF((v) => ({ ...v, [name]: e.target.value }))

  const flowLs = num(f.flowRate) * FLOW_UNITS[f.flowUnit]
  const design = { ...f, flowRate: flowLs }
  const range = num(f.inletTemp) - num(f.outletTemp)

  function create(fields) {
    const p = data.projects.find((x) => x.id === f.projectId)
    const id = save('selections', {
      projectId: f.projectId,
      code: nextSelectionCode(p, data.selections),
      date: today(),
      flowType: f.flowType,
      series: f.series,
      flowRate: Math.round(flowLs * 100) / 100,
      inletTemp: f.inletTemp,
      outletTemp: f.outletTemp,
      wetBulb: f.wetBulb,
      cells: f.cells,
      airIntakes: f.airIntakes,
      ctiCertified: f.ctiCertified || 'No',
      quantity: 1,
      currency: 'AUD',
      markup: 0,
      lowNoiseFan: 'N/A',
      others: 'N/A',
      remarks: '',
      modelCost: 0,
      listPrice: 0,
      components: defaultComponents(),
      services: defaultServices(),
      ...fields,
    })
    onCreated(id)
  }

  return (
    <Modal title="Add Selection" variant="drawer" onClose={onClose}>
      <section className="panel">
        <div className="panel-hdr">
          <h2>Selection Filter</h2>
        </div>
        <form
          className="panel-content filter-grid"
          onSubmit={(e) => {
            e.preventDefault()
            setSearch(searchModels(tables, design))
          }}
        >
          {!project && (
            <label className="span-2">
              <span>Project</span>
              <select className="form-control" value={f.projectId} onChange={set('projectId')}>
                <option value="">No project (quick selection)</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {projectTitle(p)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span>Flow Type</span>
            <select className="form-control" value={f.flowType} onChange={set('flowType')}>
              <option value="">All</option>
              {FLOW_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Series</span>
            <select className="form-control" value={f.series} onChange={set('series')}>
              <option value="">All</option>
              {SERIES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Flow Rate</span>
            <div className="input-group">
              <input type="number" step="any" min="0" className="form-control" value={f.flowRate} onChange={set('flowRate')} required />
              <select className="input-addon" value={f.flowUnit} onChange={set('flowUnit')} aria-label="Flow rate unit">
                {Object.keys(FLOW_UNITS).map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </div>
          </label>
          <TempInput label="Inlet Temperature" value={f.inletTemp} onChange={set('inletTemp')} />
          <TempInput label="Outlet Temperature" value={f.outletTemp} onChange={set('outletTemp')} />
          <TempInput label="Temperature Range" value={range > 0 ? fmt(range, 2) : ''} readOnly />
          <TempInput label="Wet Bulb Temperature" value={f.wetBulb} onChange={set('wetBulb')} />
          <label>
            <span>Cell Per Unit</span>
            <input type="number" min="1" className="form-control" value={f.cells} onChange={set('cells')} />
          </label>
          <label>
            <span>Air Intakes Per Cell</span>
            <select className="form-control" value={f.airIntakes} onChange={set('airIntakes')}>
              {AIR_INTAKES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            <span>CTI Certified</span>
            <select className="form-control" value={f.ctiCertified} onChange={set('ctiCertified')}>
              <option value="">All</option>
              <option>Yes</option>
              <option>No</option>
            </select>
          </label>
          <label>
            <span>HRT</span>
            <div className="input-group">
              <input className="form-control" readOnly value={fmt(hrtTons(design), 1)} />
              <span className="input-addon">tons</span>
            </div>
          </label>
          <label>
            <span>Heat Rejection</span>
            <div className="input-group">
              <input className="form-control" readOnly value={fmt(heatRejection(design), 0)} />
              <span className="input-addon">kW</span>
            </div>
          </label>
          <div className="filter-actions">
            <span className="muted">Please consult TRUWATER for the design conditions.</span>
            <button type="submit" className="btn btn-primary">
              <Icon name="search" size={13} />
              Search
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-hdr">
          <h2>Results</h2>
          {search?.perCell > 0 && <span className="muted small">Required {fmt(search.perCell, 2)} l/s per cell</span>}
        </div>
        <div className="panel-content flush">
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Series</th>
                  <th>Flow Type</th>
                  <th className="num">Cells</th>
                  <th className="num">Rated Flow / Cell (l/s)</th>
                  <th className="num">Margin</th>
                  <th>Rated At (WB / Range / Approach)</th>
                  <th className="actions-col" />
                </tr>
              </thead>
              <tbody>
                {!search || search.results.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty">
                      {search?.message || 'Enter the design conditions and press Search.'}
                    </td>
                  </tr>
                ) : (
                  search.results.slice(0, 50).map((r) => (
                    <tr key={r.key}>
                      <td className="strong">{r.model}</td>
                      <td>{r.table.series}</td>
                      <td>{r.table.flowType}</td>
                      <td className="num">{f.cells}</td>
                      <td className="num">{fmt(r.rated, 1)}</td>
                      <td className={r.margin < 5 ? 'num text-warning' : 'num text-success'}>+{fmt(r.margin, 1)}%</td>
                      <td className="nowrap">
                        {fmt(r.condition.wetBulb, 1)} / {fmt(r.condition.range, 1)} / {fmt(r.condition.approach, 1)} °C
                        {!r.exact && <span className="badge badge-soft" title="Nearest harder rated condition">conservative</span>}
                      </td>
                      <td className="actions-col">
                        <button
                          className="btn btn-success btn-xs"
                          onClick={() => create({ model: r.model, series: r.table.series, flowType: r.table.flowType })}
                        >
                          Select
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <form
            className="manual-model"
            onSubmit={(e) => {
              e.preventDefault()
              if (manualModel.trim()) create({ model: manualModel.trim() })
            }}
          >
            <span className="muted">Model not listed? Enter it by hand:</span>
            <input className="form-control" placeholder="e.g. ECF0711D2-2B-1" value={manualModel} onChange={(e) => setManualModel(e.target.value)} />
            <button type="submit" className="btn btn-default btn-sm" disabled={!manualModel.trim()}>
              <Icon name="plus" size={12} />
              Add selection
            </button>
          </form>
        </div>
      </section>
    </Modal>
  )
}

function TempInput({ label, ...props }) {
  return (
    <label>
      <span>{label}</span>
      <div className="input-group">
        <input type="number" step="any" className="form-control" {...props} />
        <span className="input-addon">°C</span>
      </div>
    </label>
  )
}

// ---------- View Selection: customization and pricing ----------

function SelectionDetails({ selection, onClose }) {
  const { data, save } = useStoreContext()
  const s = withDefaults(selection)
  const p = pricing(s)
  const project = projectOf(data, s)
  const update = (changes) => save('selections', { id: s.id, ...changes })
  const field = (name) => ({ value: s[name] ?? '', onChange: (e) => update({ [name]: e.target.value }) })
  const cur = s.currency || 'AUD'

  function setComponent(index, changes) {
    const components = s.components.map((c, i) => {
      if (i !== index) return c
      const next = { ...c, ...changes }
      // Going back to the default option removes its add-on price.
      if ('option' in changes && isDefault(changes.option)) Object.assign(next, { cost: 0, list: 0 })
      return next
    })
    update({ components })
  }

  function setService(index, changes) {
    const services = s.services.map((c, i) => {
      if (i !== index) return c
      const next = { ...c, ...changes }
      if ('option' in changes && isDefault(changes.option)) Object.assign(next, { cost: 0, list: 0 })
      return next
    })
    update({ services })
  }

  const setListRow = (key) => (index, changes) => update({ [key]: s[key].map((r, i) => (i === index ? { ...r, ...changes } : r)) })
  const setSpare = setListRow('spareParts')
  const setItem = setListRow('additionalItems')
  const setRfq = setListRow('rfqs')
  const rfqs = s.rfqs || []
  const sum = (rows, key) => rows.reduce((t, r) => t + num(r[key]), 0)
  const itemTotal = (r, key) => num(r[key]) * num(r.qty)
  const itemsCost = s.additionalItems.reduce((t, r) => t + itemTotal(r, 'cost'), 0)
  const itemsList = s.additionalItems.reduce((t, r) => t + itemTotal(r, 'list'), 0)

  const groups = COMPONENT_GROUPS.map((g) => g.group)
  const changed = s.components.filter((c) => !isDefault(c.option)).length

  return (
    <Modal title="View Selection" variant="drawer" onClose={onClose}>
      <ul className="nav-tabs drawer-tabs">
        <li>
          <button className="active">Customization</button>
        </li>
      </ul>
      <section className="panel">
        <div className="panel-hdr">
          <h2>
            Selection: {s.code}
            {project && <small className="muted"> · {projectTitle(project)}</small>}
          </h2>
        </div>
        <div className="panel-content detail-fields">
          <Field label="Date">
            <input type="date" className="form-control" {...field('date')} />
          </Field>
          <Field label="Model">
            <input className="form-control strong" {...field('model')} />
          </Field>
          <Field label="Low Noise/Super Low Noise Fan">
            <select className="form-control" {...field('lowNoiseFan')}>
              {['N/A', 'Low Noise', 'Super Low Noise'].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Field>
          <Field label="Others">
            <input className="form-control" {...field('others')} />
          </Field>
          <Field label="Flow Type">
            <select className="form-control" {...field('flowType')}>
              <option value="">—</option>
              {FLOW_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Cells">
            <input type="number" min="1" className="form-control" {...field('cells')} />
          </Field>
          <Field label="Flow Rate (l/s)">
            <input type="number" step="any" className="form-control" {...field('flowRate')} />
          </Field>
          <Field label="Inlet / Outlet / Wet Bulb (°C)">
            <div className="triple">
              <input type="number" step="any" className="form-control" aria-label="Inlet" {...field('inletTemp')} />
              <input type="number" step="any" className="form-control" aria-label="Outlet" {...field('outletTemp')} />
              <input type="number" step="any" className="form-control" aria-label="Wet bulb" {...field('wetBulb')} />
            </div>
          </Field>
          <Field label="Currency">
            <select className="form-control" {...field('currency')}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Markup Rate (%)">
            <input type="number" step="any" className="form-control" {...field('markup')} />
          </Field>
          <Field label="HRT / Heat Rejection">
            <div className="readout">
              {fmt(hrtTons(s), 1)} tons · {fmt(heatRejection(s), 0)} kW
            </div>
          </Field>
          <Field label="CTI Certified">
            <select className="form-control" {...field('ctiCertified')}>
              <option>Yes</option>
              <option>No</option>
            </select>
          </Field>
          <Field label="Drawing File (Not To Scale)">
            <input className="form-control" placeholder="File name or link" {...field('drawing')} />
          </Field>
          <Field label="Remarks" wide>
            <textarea rows={2} className="form-control" {...field('remarks')} />
          </Field>
        </div>
      </section>

      <section className="panel">
        <div className="panel-content flush">
          <div className="price-strip">
            <PriceBox label="Model Cost">
              <input type="number" step="any" className="form-control num" {...field('modelCost')} />
            </PriceBox>
            <PriceBox label="List Price">
              <input type="number" step="any" className="form-control num" {...field('listPrice')} />
            </PriceBox>
            <PriceBox label="Selling Price">
              <div className="readout num">{price(p.modelSelling)}</div>
            </PriceBox>
          </div>
          <div className="table-responsive">
            <table className="table custom-table">
              <thead>
                <tr>
                  <th>Specification</th>
                  <th>Customization</th>
                  <th className="num">Add-on Cost ({cur})</th>
                  <th className="num">Add-on List Price ({cur})</th>
                  <th className="num">Add-on Selling Price ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <ComponentGroup
                    key={group}
                    group={group}
                    rows={s.components.map((c, index) => ({ ...c, index })).filter((c) => c.group === group)}
                    sellingOf={p.sellingOf}
                    onChange={setComponent}
                  />
                ))}
                <tr className="total-row">
                  <td colSpan={2}>Tower &amp; Parts Total ({cur})</td>
                  <td className="num">{price(num(s.modelCost) + s.components.reduce((t, c) => t + num(c.cost), 0))}</td>
                  <td className="num">{price(num(s.listPrice) + s.components.reduce((t, c) => t + num(c.list), 0))}</td>
                  <td className="num">{price(p.modelSelling + s.components.reduce((t, c) => t + p.sellingOf(c), 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-hdr">
          <h2>Special &amp; Commissioning Tools</h2>
        </div>
        <div className="panel-content flush">
          <div className="table-responsive">
            <table className="table custom-table spare-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Required Coverage Period</th>
                  <th>Specification</th>
                  <th className="num">Qty</th>
                  <th>UOM</th>
                  <th className="num">Per Cell</th>
                  <th className="num">Cost ({cur})</th>
                  <th className="num">List Price ({cur})</th>
                  <th className="num">Selling Price ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {s.spareParts.map((r, index) => (
                  <tr key={r.name} className={num(r.list) || num(r.cost) ? 'customized' : undefined}>
                    <td>{r.name}</td>
                    <td>
                      <select className="form-control form-control-sm" value={r.period} onChange={(e) => setSpare(index, { period: e.target.value })}>
                        {COVERAGE_PERIODS.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input className="form-control form-control-sm" value={r.spec} onChange={(e) => setSpare(index, { spec: e.target.value })} />
                    </td>
                    <td className="num">
                      <input type="number" min="0" className="form-control form-control-sm num" value={r.qty || ''} placeholder="0" onChange={(e) => setSpare(index, { qty: e.target.value })} />
                    </td>
                    <td>
                      <input className="form-control form-control-sm uom" value={r.uom} placeholder="Set" onChange={(e) => setSpare(index, { uom: e.target.value })} />
                    </td>
                    <td className="num">
                      <input type="number" min="0" className="form-control form-control-sm num" value={r.perCell || ''} placeholder="0" onChange={(e) => setSpare(index, { perCell: e.target.value })} />
                    </td>
                    <AddOnCells line={r} selling={p.sellingOf(r)} onChange={(changes) => setSpare(index, changes)} />
                  </tr>
                ))}
                <tr className="total-row">
                  <td colSpan={6}>Spare Parts Total ({cur})</td>
                  <td className="num">{price(sum(s.spareParts, 'cost'))}</td>
                  <td className="num">{price(sum(s.spareParts, 'list'))}</td>
                  <td className="num">{price(s.spareParts.reduce((t, r) => t + p.sellingOf(r), 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-hdr">
          <h2>Validation &amp; Engineering Services</h2>
        </div>
        <div className="panel-content flush">
          <div className="table-responsive">
            <table className="table custom-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Service Options</th>
                  <th className="num">Cost ({cur})</th>
                  <th className="num">List Price ({cur})</th>
                  <th className="num">Selling Price ({cur})</th>
                </tr>
              </thead>
              <tbody>
                {s.services.map((c, index) => (
                  <tr key={c.name} className={isDefault(c.option) ? undefined : 'customized'}>
                    <td>{c.name}</td>
                    <td>
                      <select className="form-control form-control-sm" value={c.option} onChange={(e) => setService(index, { option: e.target.value })}>
                        <option>No (Default)</option>
                        <option>Yes</option>
                      </select>
                    </td>
                    <AddOnCells line={c} selling={p.sellingOf(c)} onChange={(changes) => setService(index, changes)} />
                  </tr>
                ))}
                <tr className="remark-row">
                  <td colSpan={5}>
                    <strong>Remark:</strong> Please note that the price for the selected testing excludes transportation, freight, and accommodation costs
                    associated with the client witnessing the testing. All such costs will be borne by the BU.
                  </td>
                </tr>
                <tr className="total-row">
                  <td colSpan={2}>Validation &amp; Engineering Services Total ({cur})</td>
                  <td className="num">{price(sum(s.services, 'cost'))}</td>
                  <td className="num">{price(sum(s.services, 'list'))}</td>
                  <td className="num">{price(s.services.reduce((t, r) => t + p.sellingOf(r), 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-hdr">
          <h2>Additional Items</h2>
          <div className="panel-toolbar">
            <button
              className="btn btn-success btn-xs"
              onClick={() => update({ additionalItems: [...s.additionalItems, { category: ITEM_CATEGORIES[0], item: '', description: '', qty: 1, uom: 'Unit', cost: 0, list: 0 }] })}
            >
              <Icon name="plus" size={12} />
              Add Item
            </button>
          </div>
        </div>
        <div className="panel-content flush">
          <div className="table-responsive">
            <table className="table custom-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Category</th>
                  <th>Item</th>
                  <th>Description</th>
                  <th className="num">Qty</th>
                  <th>UOM</th>
                  <th className="num">Cost ({cur})</th>
                  <th className="num">Price ({cur})</th>
                  <th className="num">Total Cost ({cur})</th>
                  <th className="num">Total Price ({cur})</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {s.additionalItems.length === 0 && (
                  <tr>
                    <td colSpan={11} className="empty-cell">
                      No Record Found!
                    </td>
                  </tr>
                )}
                {s.additionalItems.map((r, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td>
                      <select className="form-control form-control-sm" value={r.category} onChange={(e) => setItem(index, { category: e.target.value })}>
                        {ITEM_CATEGORIES.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input className="form-control form-control-sm" value={r.item} onChange={(e) => setItem(index, { item: e.target.value })} />
                    </td>
                    <td>
                      <input className="form-control form-control-sm" value={r.description} onChange={(e) => setItem(index, { description: e.target.value })} />
                    </td>
                    <td className="num">
                      <input type="number" min="0" className="form-control form-control-sm num" value={r.qty} onChange={(e) => setItem(index, { qty: e.target.value })} />
                    </td>
                    <td>
                      <input className="form-control form-control-sm uom" value={r.uom} onChange={(e) => setItem(index, { uom: e.target.value })} />
                    </td>
                    <td className="num">
                      <input type="number" step="any" className="form-control form-control-sm num" value={r.cost || ''} placeholder="0.00" onChange={(e) => setItem(index, { cost: e.target.value })} />
                    </td>
                    <td className="num">
                      <input type="number" step="any" className="form-control form-control-sm num" value={r.list || ''} placeholder="0.00" onChange={(e) => setItem(index, { list: e.target.value })} />
                    </td>
                    <td className="num">{price(itemTotal(r, 'cost'))}</td>
                    <td className="num">{price(itemTotal(r, 'list'))}</td>
                    <td>
                      <button
                        className="btn btn-outline-danger btn-xs"
                        title="Remove item"
                        onClick={() => update({ additionalItems: s.additionalItems.filter((_, i) => i !== index) })}
                      >
                        <Icon name="trash" size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
                {s.additionalItems.length > 0 && (
                  <tr className="total-row">
                    <td colSpan={8}>Additional Items Total ({cur})</td>
                    <td className="num">{price(itemsCost)}</td>
                    <td className="num">{price(itemsList)}</td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-hdr">
          <h2>Request for Quotation</h2>
          <ol className="stepper">
            {RFQ_STEPS.map((step, i) => (
              <li key={step} className={i < s.rfqStep ? 'done' : i === s.rfqStep ? 'current' : undefined}>
                <button type="button" title={`Set the RFQ to "${step}"`} onClick={() => update({ rfqStep: i })}>
                  <span className="step-no">{i + 1}</span>
                  {step}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="panel-content flush">
          <div className="table-responsive">
            <table className="table custom-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Requirement</th>
                  <th>Attachment</th>
                  <th>Approve By</th>
                  <th>RFQStatus</th>
                  <th>
                    <button
                      className="btn btn-light btn-xs"
                      title="Add an RFQ requirement"
                      onClick={() => update({ rfqs: [...rfqs, { category: RFQ_CATEGORIES[0], requirement: '', attachment: '', approvedBy: '', status: 'Pending' }] })}
                    >
                      <Icon name="plus" size={12} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rfqs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No RFQ requirement. Use + to request a special design or costing.
                    </td>
                  </tr>
                )}
                {rfqs.map((r, index) => (
                  <tr key={index}>
                    <td>
                      <select className="form-control form-control-sm" value={r.category} onChange={(e) => setRfq(index, { category: e.target.value })}>
                        {RFQ_CATEGORIES.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input className="form-control form-control-sm" value={r.requirement} onChange={(e) => setRfq(index, { requirement: e.target.value })} />
                    </td>
                    <td>
                      <input className="form-control form-control-sm" placeholder="File name or link" value={r.attachment} onChange={(e) => setRfq(index, { attachment: e.target.value })} />
                    </td>
                    <td>
                      <input className="form-control form-control-sm" value={r.approvedBy} onChange={(e) => setRfq(index, { approvedBy: e.target.value })} />
                    </td>
                    <td>
                      <select className="form-control form-control-sm" value={r.status} onChange={(e) => setRfq(index, { status: e.target.value })}>
                        {RFQ_STATUSES.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button className="btn btn-outline-danger btn-xs" title="Remove requirement" onClick={() => update({ rfqs: rfqs.filter((_, i) => i !== index) })}>
                        <Icon name="trash" size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <table className="table custom-table grand-table">
            <tbody>
              <tr className="grand-row">
                <td>Grand Total ({cur})</td>
                <td className="num">{price(p.totalCost)}</td>
                <td className="num">{price(p.totalList)}</td>
                <td className="num">{price(p.totalSelling)}</td>
              </tr>
              <tr>
                <td>
                  <label className="inline-field">
                    Lead Time Estimate
                    <input type="number" min="0" step="0.5" className="form-control form-control-sm num" placeholder="—" {...field('leadTime')} />
                    weeks
                  </label>
                </td>
                <td colSpan={3}>
                  <label className="inline-field">
                    Number of Container
                    <input className="form-control form-control-sm" placeholder="1 x 40ft HC" {...field('containers')} />
                  </label>
                </td>
              </tr>
              <tr className="remark-row">
                <td colSpan={4}>
                  <strong>Remark:</strong> The number of containers and local lorries are applicable for standard towers with optional items, exclude
                  PFRP main framework, internal piping, right-angle gearbox drives, bonded infill for counterflow towers, CBU, partial CBU, and modular
                  shipments. Please request logistics details for these specific configurations by case basis.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="grand-total">
        <div>
          <span className="muted">{changed} customized component{changed === 1 ? '' : 's'}</span>
        </div>
        <div className="grand-figures">
          <span>
            Total Cost <strong>{price(p.totalCost)}</strong>
          </span>
          <span>
            Total List <strong>{price(p.totalList)}</strong>
          </span>
          <span className="grand-selling">
            Selling Price <strong>
              {cur} {price(p.totalSelling)}
            </strong>
          </span>
        </div>
      </div>

      <div className="drawer-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={s.rfqStep > 0}
          title={s.rfqStep > 0 ? `RFQ already at "${RFQ_STEPS[s.rfqStep]}"` : 'Send this selection for AE review'}
          onClick={() => {
            update({ rfqStep: 1 })
            onClose()
          }}
        >
          <Icon name="send" size={13} />
          {s.rfqStep > 0 ? `RFQ: ${RFQ_STEPS[s.rfqStep]}` : 'Submit RFQ'}
        </button>
        <span className="spacer" />
        <span className="muted saved-hint">
          <Icon name="check" size={12} /> Changes save as you go
        </span>
        <button type="button" className="btn btn-default" onClick={onClose}>
          Back
        </button>
        <button type="button" className="btn btn-success" onClick={onClose}>
          <Icon name="check" size={13} />
          Save Selection
        </button>
      </div>
    </Modal>
  )
}

function ComponentGroup({ group, rows, sellingOf, onChange }) {
  return (
    <>
      <tr className="group-row">
        <td colSpan={5}>{group}</td>
      </tr>
      {rows.map((c) => (
        <tr key={c.spec} className={isDefault(c.option) ? undefined : 'customized'}>
          <td>{c.spec}</td>
          <td>
            <select className="form-control form-control-sm" value={c.option} onChange={(e) => onChange(c.index, { option: e.target.value })}>
              {optionsFor(c.spec).map((o) => (
                <option key={o}>{o}</option>
              ))}
              {!optionsFor(c.spec).includes(c.option) && <option>{c.option}</option>}
            </select>
          </td>
          <AddOnCells line={c} selling={sellingOf(c)} onChange={(changes) => onChange(c.index, changes)} />
        </tr>
      ))}
    </>
  )
}

function AddOnCells({ line, selling, onChange }) {
  const off = isDefault(line.option)
  return (
    <>
      <td className="num">
        <input
          type="number"
          step="any"
          className="form-control form-control-sm num"
          value={line.cost || ''}
          placeholder="0.00"
          disabled={off}
          onChange={(e) => onChange({ cost: e.target.value })}
        />
      </td>
      <td className="num">
        <input
          type="number"
          step="any"
          className="form-control form-control-sm num"
          value={line.list || ''}
          placeholder="0.00"
          disabled={off}
          onChange={(e) => onChange({ list: e.target.value })}
        />
      </td>
      <td className="num">{price(selling)}</td>
    </>
  )
}

function Field({ label, children, wide }) {
  return (
    <label className={wide ? 'wide' : undefined}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function PriceBox({ label, children }) {
  return (
    <label className="price-box">
      <span>{label}</span>
      {children}
    </label>
  )
}

// ---------- Quotation tab ----------

const APPROVALS = { cost: 'Cost Approval Requested', final: 'Final Approval Requested' }

// Next running number after the highest used, e.g. TTA/AST/12099/2026.
function nextQuoteNumber(quotations) {
  const used = quotations.map((q) => /\/(\d+)\/\d{4}$/.exec(q.number || '')).filter(Boolean)
  if (used.length === 0) return ''
  const last = used.reduce((a, b) => (Number(b[1]) > Number(a[1]) ? b : a))
  return last.input.replace(/\/(\d+)\/(\d{4})$/, `/${Number(last[1]) + 1}/${new Date().getFullYear()}`)
}

export function QuotationTab({ project }) {
  const { data, save, remove } = useStoreContext()
  const [editing, setEditing] = useState(null)
  const quotes = data.quotations.filter((q) => q.projectId === project.id)
  const selections = data.selections.filter((s) => s.projectId === project.id)
  const contact = data.contacts.find((c) => c.id === project.contactId)
  const total = (q) => quotationFigures(q, data.selections).total

  const blank = (type) => ({
    name: projectTitle(project),
    number: nextQuoteNumber(data.quotations),
    date: today(),
    type,
    issuedBy: ISSUING_COMPANIES[0],
    company: project.client || '',
    status: 'Open',
    contactName: contact?.name || '',
    contactPhone: contact?.phone || '',
    contactEmail: contact?.email || '',
    currency: selections[0]?.currency || 'AUD',
    incoterm: 'DAP',
    salesUser: data.quotations.at(-1)?.salesUser || '',
    delivery: TERMS.delivery[0],
    paymentTerms: TERMS.paymentTerms[0],
    validity: TERMS.validity[0],
    warranty: TERMS.warranty[0],
    exclusion: TERMS.exclusion[0],
    remarks: '',
    taxRate: 0,
    discount: 0,
    items: type === 'Freehand' ? [] : selections.slice(0, 1).map((s) => ({ selectionId: s.id, qty: 1 })),
    lines: type === 'Freehand' ? [{ name: '', spec: '', qty: 1, uom: 'Unit', cost: 0, price: 0 }] : [],
  })

  function exportCsv() {
    const rows = [['Quotation No', 'No', 'Date', 'Company', 'Type', 'Currency', 'Total Price', 'Status', 'Approval Status']]
    quotes.forEach((q) => rows.push([q.name, q.number, q.date, q.company, q.type || 'Normal', q.currency, total(q).toFixed(2), q.status, q.approval || '']))
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${project.ref || 'project'}-quotations.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const columns = [
    { key: 'no', label: 'No', render: (q) => quotes.indexOf(q) + 1, className: 'num-col' },
    { key: 'name', label: 'Quotation No', render: (q) => <span className="strong link-like">{q.name}</span>, sort: (q) => q.name },
    { key: 'number', label: 'No', render: (q) => <span className="strong">{q.number || '—'}</span>, sort: (q) => q.number, className: 'nowrap' },
    { key: 'date', label: 'Date', render: (q) => q.date || '—', sort: (q) => q.date, className: 'nowrap' },
    { key: 'company', label: 'Company', render: (q) => q.company || '—', sort: (q) => q.company },
    { key: 'type', label: 'Type', render: (q) => q.type || 'Normal' },
    { key: 'currency', label: 'Currency', render: (q) => q.currency || 'AUD' },
    { key: 'total', label: 'Total Price', render: (q) => <span className="strong">{price(total(q))}</span>, sort: total, className: 'num' },
    {
      key: 'status',
      label: 'Status',
      render: (q) => <span className={`badge quote-${slug(q.status || 'Open')}`}>{q.status || 'Open'}</span>,
      sort: (q) => q.status,
    },
    { key: 'approval', label: 'Approval Status', render: (q) => q.approval || '-', sort: (q) => q.approval },
    {
      key: 'actions',
      label: 'Action',
      className: 'actions-col',
      render: (q) => (
        <div className="row-actions" onClick={(e) => e.stopPropagation()}>
          <div className="btn-group">
            <button className="btn btn-info btn-xs" title="Details" onClick={() => setEditing(q)}>
              <Icon name="edit" size={12} />
            </button>
            <button
              className="btn btn-light btn-xs"
              title="Duplicate"
              onClick={() => {
                const copy = { ...q }
                delete copy.id
                save('quotations', { ...copy, name: `${q.name} (copy)`, number: nextQuoteNumber(data.quotations), status: 'Open', approval: '' })
              }}
            >
              <Icon name="copy" size={12} />
            </button>
            <button
              className="btn btn-outline-danger btn-xs"
              title="Delete"
              onClick={() => window.confirm(`Delete quotation ${q.name}?`) && remove('quotations', q.id)}
            >
              <Icon name="trash" size={12} />
            </button>
          </div>
        </div>
      ),
    },
  ]

  return (
    <Panel
      title="Quotation"
      icon="file"
      flush
      toolbar={
        <>
          <button
            className="btn btn-success btn-xs"
            disabled={selections.length === 0}
            title={selections.length === 0 ? 'Add a selection first, or use Freehand' : undefined}
            onClick={() => setEditing(blank('Normal'))}
          >
            <Icon name="plus" size={12} />
            Add New
          </button>
          <button className="btn btn-outline-success btn-xs" onClick={() => setEditing(blank('Freehand'))}>
            <Icon name="plus" size={12} />
            Freehand
          </button>
          <button className="btn btn-outline-success btn-xs" disabled={quotes.length === 0} onClick={exportCsv}>
            <Icon name="download" size={12} />
            Export
          </button>
        </>
      }
    >
      {quotes.length === 0 ? (
        <Empty>
          {selections.length === 0
            ? 'No quotation yet. Add a tower selection first, or start a Freehand quotation.'
            : 'No quotation yet. Use Add New to quote the selections.'}
        </Empty>
      ) : (
        <DataTable columns={columns} rows={quotes} onRowClick={setEditing} empty="No data available in table" />
      )}
      {editing && (
        <QuotationForm
          quote={editing}
          selections={selections}
          contacts={data.contacts}
          onClose={() => setEditing(null)}
          onSave={(q) => {
            save('quotations', { ...q, projectId: project.id })
            setEditing(null)
          }}
        />
      )}
    </Panel>
  )
}

// A quotation term picked from the usual wordings, or typed in with "Custom".
function TermField({ label, options, value, onChange, wide }) {
  const custom = !options.includes(value)
  return (
    <Field label={label} wide={wide}>
      <select className="form-control" value={custom ? 'Custom' : value} onChange={(e) => onChange(e.target.value === 'Custom' ? '' : e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o.split('\n')[0].slice(0, 70)}
            {o.length > 70 || o.includes('\n') ? '…' : ''}
          </option>
        ))}
        <option value="Custom">Custom</option>
      </select>
      {custom ? (
        <textarea rows={3} className="form-control" placeholder="Type the wording" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="term-text">{value}</div>
      )}
    </Field>
  )
}

function QuotationForm({ quote, selections, contacts, onClose, onSave }) {
  // Quotations saved before these fields existed get the usual terms.
  const [q, setQ] = useState({
    lines: [],
    items: [],
    issuedBy: ISSUING_COMPANIES[0],
    incoterm: 'DAP',
    delivery: TERMS.delivery[0],
    paymentTerms: TERMS.paymentTerms[0],
    validity: TERMS.validity[0],
    warranty: TERMS.warranty[0],
    exclusion: TERMS.exclusion[0],
    ...quote,
  })
  const [pick, setPick] = useState('')
  const set = (name) => (e) => setQ((v) => ({ ...v, [name]: e.target.value }))
  const setValue = (name) => (value) => setQ((v) => ({ ...v, [name]: value }))
  const f = quotationFigures(q, selections)
  const cur = q.currency || 'AUD'
  const available = selections.filter((s) => !q.items.some((i) => i.selectionId === s.id))
  const setQty = (id, qty) => setQ((v) => ({ ...v, items: v.items.map((i) => (i.selectionId === id ? { ...i, qty } : i)) }))
  const setLine = (k, changes) => setQ((v) => ({ ...v, lines: v.lines.map((l, i) => (i === k ? { ...l, ...changes } : l)) }))
  const companies = [...new Set(contacts.map((c) => c.company).filter(Boolean))].sort()
  const included = q.items.map((i) => selections.find((s) => s.id === i.selectionId)).filter(Boolean)

  function pickContact(name) {
    const c = contacts.find((x) => x.name === name)
    setQ((v) => ({ ...v, contactName: name, ...(c && { contactPhone: c.phone || '', contactEmail: c.email || '', company: v.company || c.company || '' }) }))
  }

  function submit(changes = {}) {
    onSave({ ...q, ...changes })
  }

  return (
    <Modal title="Quotation" variant="drawer" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <section className="panel">
          <div className="panel-hdr">
            <h2>
              Quotation{q.number ? `: ${q.number}` : ''}
              {q.type === 'Freehand' && <span className="badge badge-soft">Freehand</span>}
            </h2>
          </div>
          <div className="panel-content detail-fields">
            <Field label="Issued Company *">
              <select className="form-control" value={q.issuedBy} onChange={set('issuedBy')}>
                {[...new Set([...ISSUING_COMPANIES, q.issuedBy].filter(Boolean))].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Field>
            <Field label="To Company *">
              <input className="form-control" list="quote-companies" required value={q.company} onChange={set('company')} />
              <datalist id="quote-companies">
                {companies.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Date *">
              <input type="date" className="form-control" required value={q.date} onChange={set('date')} />
            </Field>
            <Field label="Status *">
              <select className="form-control" value={q.status} onChange={set('status')}>
                {QUOTE_STATUSES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Contact Name *">
              <input className="form-control" list="quote-contacts" required value={q.contactName || ''} onChange={(e) => pickContact(e.target.value)} />
              <datalist id="quote-contacts">
                {contacts.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.company}
                  </option>
                ))}
              </datalist>
            </Field>
            <Field label="Contact No.">
              <input className="form-control" value={q.contactPhone || ''} onChange={set('contactPhone')} />
            </Field>
            <Field label="Contact Email">
              <input type="email" className="form-control" value={q.contactEmail || ''} onChange={set('contactEmail')} />
            </Field>
            <Field label="Sales User">
              <input className="form-control" value={q.salesUser || ''} onChange={set('salesUser')} />
            </Field>
            <Field label="Currency *">
              <select className="form-control" value={cur} onChange={set('currency')}>
                {CURRENCIES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Incoterm *">
              <select className="form-control" value={q.incoterm || 'DAP'} onChange={set('incoterm')}>
                {INCOTERMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Quotation No *">
              <input className="form-control" required value={q.name} onChange={set('name')} />
            </Field>
            <Field label="Running No">
              <input className="form-control" placeholder="TTA/AST/12098/2026" value={q.number || ''} onChange={set('number')} />
            </Field>
            <TermField label="Delivery *" options={TERMS.delivery} value={q.delivery ?? ''} onChange={setValue('delivery')} />
            <TermField label="Payment Terms *" options={TERMS.paymentTerms} value={q.paymentTerms ?? ''} onChange={setValue('paymentTerms')} />
            <TermField label="Validity *" options={TERMS.validity} value={q.validity ?? ''} onChange={setValue('validity')} />
            <TermField label="Warranty *" options={TERMS.warranty} value={q.warranty ?? ''} onChange={setValue('warranty')} />
            <TermField label="Exclusion *" options={TERMS.exclusion} value={q.exclusion ?? ''} onChange={setValue('exclusion')} wide />
            <Field label="Remarks" wide>
              <textarea rows={2} className="form-control" value={q.remarks || ''} onChange={set('remarks')} />
            </Field>
          </div>
        </section>

        <section className="panel">
          <div className="panel-hdr">
            <h2>Model and Customization Details</h2>
          </div>
          <div className="panel-content">
            {q.type !== 'Freehand' && (
              <div className="pick-row">
                <label>
                  <span>Selection</span>
                  <select className="form-control" value={pick} onChange={(e) => setPick(e.target.value)}>
                    <option value="">{available.length ? 'Choose a selection to add' : 'All selections are in this quotation'}</option>
                    {available.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} · {s.model}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={!pick}
                  onClick={() => {
                    setQ((v) => ({ ...v, items: [...v.items, { selectionId: pick, qty: 1 }] }))
                    setPick('')
                  }}
                >
                  Select
                </button>
              </div>
            )}
          </div>
          <div className="panel-content flush">
            <div className="table-responsive">
              <table className="table custom-table quote-lines">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Model Custom Name</th>
                    <th>Specification</th>
                    <th className="num">Qty</th>
                    <th>UOM</th>
                    <th className="num">Cost / Unit ({cur})</th>
                    <th className="num">Selling Price / Unit ({cur})</th>
                    <th className="num">Total Cost ({cur})</th>
                    <th className="num">Total Selling Price ({cur})</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {f.lines.length === 0 && (
                    <tr>
                      <td colSpan={10} className="empty-cell">
                        No Record Found!
                      </td>
                    </tr>
                  )}
                  {f.lines.map((l) =>
                    l.free === undefined ? (
                      <tr key={l.key} className={l.main ? 'main-line' : 'sub-line'}>
                        <td>{l.no}</td>
                        <td className={l.main ? 'strong' : undefined}>{l.name}</td>
                        <td>{l.spec}</td>
                        <td className="num">
                          {l.main ? (
                            <input
                              type="number"
                              min="1"
                              className="form-control form-control-sm num qty-input"
                              aria-label="Quantity"
                              value={l.item.qty}
                              onChange={(e) => setQty(l.item.selectionId, e.target.value)}
                            />
                          ) : (
                            l.qty
                          )}
                        </td>
                        <td>Unit</td>
                        <td className="num">{price(l.cost)}</td>
                        <td className="num">{price(l.selling)}</td>
                        <td className="num">{price(l.cost * l.qty)}</td>
                        <td className="num">{price(l.selling * l.qty)}</td>
                        <td>
                          {l.main && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-xs"
                              title="Remove from quotation"
                              onClick={() => setQ((v) => ({ ...v, items: v.items.filter((i) => i !== l.item) }))}
                            >
                              <Icon name="trash" size={12} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      <tr key={l.key} className="main-line">
                        <td>{l.no}</td>
                        <td>
                          <input className="form-control form-control-sm" placeholder="Item" value={q.lines[l.free].name} onChange={(e) => setLine(l.free, { name: e.target.value })} />
                        </td>
                        <td>
                          <input className="form-control form-control-sm" placeholder="Specification" value={q.lines[l.free].spec} onChange={(e) => setLine(l.free, { spec: e.target.value })} />
                        </td>
                        <td className="num">
                          <input type="number" min="0" className="form-control form-control-sm num qty-input" value={q.lines[l.free].qty} onChange={(e) => setLine(l.free, { qty: e.target.value })} />
                        </td>
                        <td>
                          <input className="form-control form-control-sm uom" value={q.lines[l.free].uom} onChange={(e) => setLine(l.free, { uom: e.target.value })} />
                        </td>
                        <td className="num">
                          <input type="number" step="any" className="form-control form-control-sm num" value={q.lines[l.free].cost || ''} placeholder="0.00" onChange={(e) => setLine(l.free, { cost: e.target.value })} />
                        </td>
                        <td className="num">
                          <input type="number" step="any" className="form-control form-control-sm num" value={q.lines[l.free].price || ''} placeholder="0.00" onChange={(e) => setLine(l.free, { price: e.target.value })} />
                        </td>
                        <td className="num">{price(l.cost * l.qty)}</td>
                        <td className="num">{price(l.selling * l.qty)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-xs"
                            title="Remove line"
                            onClick={() => setQ((v) => ({ ...v, lines: v.lines.filter((_, i) => i !== l.free) }))}
                          >
                            <Icon name="trash" size={12} />
                          </button>
                        </td>
                      </tr>
                    ),
                  )}
                  <tr>
                    <td colSpan={10}>
                      <button
                        type="button"
                        className="btn btn-light btn-xs"
                        onClick={() => setQ((v) => ({ ...v, lines: [...v.lines, { name: '', spec: '', qty: 1, uom: 'Unit', cost: 0, price: 0 }] }))}
                      >
                        <Icon name="plus" size={12} />
                        Add freehand line
                      </button>
                    </td>
                  </tr>
                  <tr className="total-row">
                    <td colSpan={7}>Sub Total</td>
                    <td className="num">{price(f.cost)}</td>
                    <td className="num">{price(f.selling)}</td>
                    <td />
                  </tr>
                  <tr>
                    <td colSpan={7} className="num">
                      Discount ({cur})
                    </td>
                    <td />
                    <td className="num">
                      <input type="number" step="any" min="0" className="form-control form-control-sm num" value={q.discount || ''} placeholder="0.00" onChange={set('discount')} />
                    </td>
                    <td />
                  </tr>
                  <tr>
                    <td colSpan={7} className="num">
                      <select
                        className="form-control form-control-sm tax-select"
                        value={num(q.taxRate)}
                        onChange={(e) => setQ((v) => ({ ...v, taxRate: Number(e.target.value) }))}
                      >
                        {TAX_OPTIONS.map(([label, rate]) => (
                          <option key={label} value={rate}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="num">{fmt(q.taxRate || 0, 2)} %</td>
                    <td className="num">{price(f.tax)}</td>
                    <td />
                  </tr>
                  <tr className="grand-row">
                    <td colSpan={7}>Grand Total ({cur})</td>
                    <td className="num">{price(f.cost)}</td>
                    <td className="num">{price(f.total)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {included.length > 0 && (
          <section className="panel">
            <div className="panel-hdr">
              <h2>Lead Time &amp; Transport</h2>
            </div>
            <div className="panel-content flush">
              <table className="table custom-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Model Custom Name</th>
                    <th className="num">Qty</th>
                    <th className="num">Lead Time (weeks)</th>
                    <th>Container</th>
                  </tr>
                </thead>
                <tbody>
                  {included.map((s, i) => (
                    <tr key={s.id}>
                      <td>{i + 1}</td>
                      <td>{s.model || s.code}</td>
                      <td className="num">{q.items.find((it) => it.selectionId === s.id)?.qty}</td>
                      <td className="num">{s.leadTime || '—'}</td>
                      <td>{s.containers || '—'}</td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td colSpan={3}>Total Lead Time</td>
                    <td className="num">{fmt(Math.max(0, ...included.map((s) => num(s.leadTime))), 1)} weeks</td>
                    <td className="muted small">Set lead time and containers on each selection.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="panel">
          <div className="panel-hdr">
            <h2>Billings</h2>
          </div>
          <div className="panel-content billing-grid">
            <PriceBox label="Subtotal Cost">
              <div className="readout num">{price(f.cost)}</div>
            </PriceBox>
            <PriceBox label="Subtotal Selling Price">
              <div className="readout num">{price(f.selling)}</div>
            </PriceBox>
            <PriceBox label="Total Discount">
              <div className="readout num">{price(f.discount)}</div>
            </PriceBox>
            <PriceBox label="Grand Total Cost">
              <div className="readout num">{price(f.cost)}</div>
            </PriceBox>
            <PriceBox label="Grand Total Selling Price">
              <div className="readout num strong">{price(f.total)}</div>
            </PriceBox>
            <PriceBox label="Estimate Profit">
              <div className={`readout num ${f.profit < 0 ? 'text-danger' : 'text-success'}`}>{price(f.profit)}</div>
            </PriceBox>
            <PriceBox label="Estimate Margin">
              <div className={`readout num ${f.margin < 0 ? 'text-danger' : 'text-success'}`}>{fmt(f.margin, 2)} %</div>
            </PriceBox>
            <PriceBox label="Approval Status">
              <div className="readout">{q.approval || '-'}</div>
            </PriceBox>
          </div>
        </section>

        <div className="drawer-actions">
          <button type="button" className="btn btn-primary" onClick={() => submit({ approval: APPROVALS.final })}>
            Request Final Approval
          </button>
          <button type="button" className="btn btn-primary" onClick={() => submit({ approval: APPROVALS.cost })}>
            Request Cost Approval
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-default" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-success">
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- Performance tables used by the search ----------

function PerformanceTables() {
  const { tables, add, removeTable, isImported } = useTowerTables()
  const input = useRef(null)

  async function onFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = parseTables(JSON.parse(await file.text()))
      add(parsed)
      window.alert(`Imported ${parsed.length} table${parsed.length === 1 ? '' : 's'}.`)
    } catch (err) {
      window.alert(`Could not import: ${err.message}`)
    }
  }

  return (
    <Panel
      title="Performance tables"
      icon="layers"
      flush
      toolbar={
        <>
          <button className="btn btn-default btn-xs" onClick={() => input.current.click()}>
            <Icon name="upload" size={12} />
            Import table
          </button>
          <input ref={input} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </>
      }
    >
      <table className="table">
        <thead>
          <tr>
            <th>Maker</th>
            <th>Series</th>
            <th>Flow Type</th>
            <th className="num">Models</th>
            <th className="num">Rated Conditions</th>
            <th>Source</th>
            <th className="actions-col" />
          </tr>
        </thead>
        <tbody>
          {tables.map((t) => (
            <tr key={t.id}>
              <td className="strong">{t.maker}</td>
              <td>{t.series}</td>
              <td>{t.flowType}</td>
              <td className="num">{t.models.length}</td>
              <td className="num">{t.conditions.length}</td>
              <td className="muted small">{t.source || '—'}</td>
              <td className="actions-col">
                {isImported(t.id) ? (
                  <button className="btn btn-outline-danger btn-xs" title="Remove table" onClick={() => removeTable(t.id)}>
                    <Icon name="trash" size={12} />
                  </button>
                ) : (
                  <span className="badge badge-soft">Built in</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}
