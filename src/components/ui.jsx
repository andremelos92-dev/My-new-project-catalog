import { useEffect, useRef, useState } from 'react'
import { Icon } from './icons.jsx'

// variant: "drawer" slides in from the right, as wide as the page allows.
export function Modal({ title, onClose, children, variant }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
    // showModal() focuses the close button; put the cursor in the first field instead.
    ref.current.querySelector('.modal-body :is(input, select, textarea):not([type=hidden]):not([disabled])')?.focus()
  }, [])
  return (
    <dialog ref={ref} className={variant ? `modal modal-${variant}` : "modal"} onClose={onClose}>
      <div className="modal-header">
        <h2>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={() => ref.current.close()}>
          <Icon name="x" />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  )
}

// Renders a form from a list of field definitions:
// { name, label, type: text|email|tel|url|number|date|textarea|select, options, suggestions, required, placeholder, wide }
export function RecordForm({ fields, initial = {}, submitLabel = 'Save', onSubmit, onCancel, inline }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? f.default ?? ''])),
  )
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }))

  function submit(e) {
    e.preventDefault()
    const record = { ...values }
    for (const f of fields) {
      if (f.type === 'number') record[f.name] = Number(record[f.name]) || 0
      if (typeof record[f.name] === 'string') record[f.name] = record[f.name].trim()
    }
    onSubmit(record)
  }

  return (
    <form className={inline ? 'record-form inline' : 'record-form'} onSubmit={submit}>
      {fields.map((f) => (
        <label key={f.name} className={f.type === 'textarea' || f.wide ? 'wide' : undefined}>
          <span>
            {f.label}
            {f.required && <em className="required">*</em>}
          </span>
          <Input field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} />
        </label>
      ))}
      <div className="form-actions wide">
        {onCancel && (
          <button type="button" className="btn btn-default" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-success">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

function Input({ field, value, onChange }) {
  const common = {
    value,
    required: field.required,
    autoFocus: field.autoFocus,
    placeholder: field.placeholder,
    className: 'form-control',
    onChange: (e) => onChange(e.target.value),
  }
  if (field.type === 'textarea') return <textarea rows={3} {...common} />
  if (field.type === 'select') {
    return (
      <select {...common}>
        {field.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    )
  }
  if (field.suggestions) {
    // Free text with a list to pick from, so values outside the list still work.
    const listId = `list-${field.name}`
    return (
      <>
        <input type="text" list={listId} autoComplete="off" {...common} />
        <datalist id={listId}>
          {field.suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </>
    )
  }
  return <input type={field.type || 'text'} min={field.type === 'number' ? 0 : undefined} {...common} />
}

// Edit/delete buttons plus the modal that edits the record.
export function RecordActions({ title, fields, record, onSave, onDelete, compact }) {
  const [editing, setEditing] = useState(false)
  const size = compact ? 'btn-xs' : 'btn-sm'
  return (
    <div className="btn-group">
      <button className={`btn btn-default ${size}`} onClick={() => setEditing(true)} title={`Edit ${title.toLowerCase()}`}>
        <Icon name="edit" size={13} />
        {!compact && 'Edit'}
      </button>
      <button
        className={`btn btn-outline-danger ${size}`}
        title={`Delete ${title.toLowerCase()}`}
        onClick={() => window.confirm(`Delete this ${title.toLowerCase()}?`) && onDelete()}
      >
        <Icon name="trash" size={13} />
        {!compact && 'Delete'}
      </button>
      {editing && (
        <Modal title={`Edit ${title.toLowerCase()}`} onClose={() => setEditing(false)}>
          <RecordForm
            fields={fields}
            initial={record}
            onCancel={() => setEditing(false)}
            onSubmit={(values) => {
              onSave(values)
              setEditing(false)
            }}
          />
        </Modal>
      )}
    </div>
  )
}

// A "New …" button that opens a form in a modal.
export function CreateButton({ label, fields, initial, onCreate, small }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={small ? 'btn btn-success btn-xs' : 'btn btn-success'} onClick={() => setOpen(true)}>
        <Icon name="plus" size={small ? 12 : 14} />
        {label}
      </button>
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <RecordForm
            fields={fields}
            initial={initial}
            submitLabel="Create"
            onCancel={() => setOpen(false)}
            onSubmit={(values) => {
              onCreate(values)
              setOpen(false)
            }}
          />
        </Modal>
      )}
    </>
  )
}

// Breadcrumb trail, then the page title with its icon, and the page's buttons on the right.
// `crumbs` is a list of [label, href]; the last one is the current page and needs no href.
export function PageHeader({ icon, title, subtitle, crumbs = [], children }) {
  return (
    <>
      <ol className="breadcrumb">
        <li>
          <a href="#/">RFQ Tracker</a>
        </li>
        {crumbs.map(([label, href]) => (
          <li key={label}>{href ? <a href={href}>{label}</a> : label}</li>
        ))}
      </ol>
      <header className="subheader">
        <h1 className="subheader-title">
          {icon && <Icon name={icon} size={22} />}
          <span>{title}</span>
          {subtitle && <small>{subtitle}</small>}
        </h1>
        {children && <div className="subheader-actions">{children}</div>}
      </header>
    </>
  )
}

// A boxed panel with a header bar, the building block of every page.
export function Panel({ title, icon, toolbar, children, className, flush }) {
  return (
    <section className={className ? `panel ${className}` : 'panel'}>
      <div className="panel-hdr">
        <h2>
          {icon && <Icon name={icon} size={15} />}
          {title}
        </h2>
        {toolbar && <div className="panel-toolbar">{toolbar}</div>}
      </div>
      <div className={flush ? 'panel-content flush' : 'panel-content'}>{children}</div>
    </section>
  )
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="search-box">
      <Icon name="search" size={14} />
      <input type="search" className="form-control" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

const PAGE_SIZES = [10, 25, 50, 100]

function compare(a, b) {
  if (a === b) return 0
  if (a === '' || a === null || a === undefined) return 1
  if (b === '' || b === null || b === undefined) return -1
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true })
}

// A table with sortable columns and pages, in the style of a DataTables grid.
// columns: [{ key, label, render(row), sort(row) (omit to make it unsortable), className }]
// Rows keep the order they were given until a column header is clicked.
export function DataTable({ columns, rows, onRowClick, empty = 'No records.' }) {
  const [sort, setSort] = useState(null)
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(0)

  const sorted = sort
    ? [...rows].sort((a, b) => {
        const col = columns.find((c) => c.key === sort.key)
        return compare(col.sort(a), col.sort(b)) * sort.dir
      })
    : rows
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pages - 1)
  const shown = sorted.slice(current * pageSize, (current + 1) * pageSize)

  function toggle(col) {
    if (!col.sort) return
    setSort((s) => (s?.key === col.key ? (s.dir === 1 ? { key: col.key, dir: -1 } : null) : { key: col.key, dir: 1 }))
  }

  return (
    <div className="datatable">
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={[col.className, col.sort && 'sortable'].filter(Boolean).join(' ') || undefined}
                  onClick={() => toggle(col)}
                  aria-sort={sort?.key === col.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                >
                  {col.label}
                  {col.sort && (
                    <Icon
                      name={sort?.key === col.key ? (sort.dir === 1 ? 'sortUp' : 'sortDown') : 'sort'}
                      size={11}
                      className={sort?.key === col.key ? 'sort-icon active' : 'sort-icon'}
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="table-empty">
                  {empty}
                </td>
              </tr>
            ) : (
              shown.map((row) => (
                <tr key={row.id} onClick={onRowClick && (() => onRowClick(row))} className={onRowClick ? 'clickable' : undefined}>
                  {columns.map((col) => (
                    <td key={col.key} className={col.className}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="datatable-footer">
        <label className="page-size">
          Show
          <select
            className="form-control"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value))
              setPage(0)
            }}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          entries
        </label>
        <span className="datatable-info">
          {sorted.length === 0
            ? 'Showing 0 entries'
            : `Showing ${current * pageSize + 1} to ${current * pageSize + shown.length} of ${sorted.length} entries`}
        </span>
        <div className="pagination">
          <button className="page-link" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page">
            <Icon name="chevronLeft" size={13} />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} className={i === current ? 'page-link active' : 'page-link'} onClick={() => setPage(i)}>
              {i + 1}
            </button>
          ))}
          <button className="page-link" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page">
            <Icon name="chevronRight" size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
