import { useEffect, useRef, useState } from 'react'
import './App.css'
import { CompanyDetail, CompanyList } from './components/Companies.jsx'
import { ContactDetail, ContactList } from './components/Contacts.jsx'
import { DocumentList } from './components/Documents.jsx'
import { Home } from './components/Home.jsx'
import { LeadList } from './components/Leads.jsx'
import { TaskList } from './components/Tasks.jsx'
import { Icon } from './components/icons.jsx'
import { ProjectDetail, ProjectList } from './components/Projects.jsx'
import { Reports } from './components/Reports.jsx'
import { QuickSelection } from './components/Selections.jsx'
import { TeamMenu } from './components/Team.jsx'
import { daysUntil, isMine, isOpen, isOpenLead, matches, openTasks, projectTitle, urgency } from './format.js'
import { StoreContext, exportData, navigate, readImport, useRoute, useStore, useStoreContext } from './store.js'

const NAV = [
  ['home', 'Dashboard', 'dashboard'],
  ['companies', 'Company', 'list'],
  ['leads', 'Leads', 'layers'],
  ['tasks', 'Tasks', 'check'],
  ['projects', 'Projects', 'folder'],
  ['selection', 'Quick Selection', 'tower'],
  ['documents', 'Documents', 'file'],
  ['contacts', 'Contacts', 'users'],
  ['reports', 'Report', 'trophy'],
]

function Page({ section, id }) {
  if (section === 'projects') return id ? <ProjectDetail id={id} /> : <ProjectList />
  if (section === 'companies') return id ? <CompanyDetail id={id} /> : <CompanyList />
  if (section === 'leads') return <LeadList />
  if (section === 'tasks') return <TaskList />
  if (section === 'contacts') return id ? <ContactDetail id={id} /> : <ContactList />
  if (section === 'documents') return <DocumentList />
  if (section === 'selection') return <QuickSelection />
  if (section === 'reports') return <Reports />
  return <Home />
}

function App() {
  const store = useStore()
  const { section, id } = useRoute()
  const fileInput = useRef(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('rfq-sidebar') === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const { data } = store

  useEffect(() => {
    localStorage.setItem('rfq-sidebar', collapsed ? 'collapsed' : 'open')
  }, [collapsed])

  const tasksDue = openTasks(data, (t) => isMine(t, store.currentUser) && t.dueDate && daysUntil(t.dueDate) <= 0).length
  const counts = {
    home: data.projects.filter((p) => urgency(p, data) <= 2).length + tasksDue,
    leads: data.leads.filter(isOpenLead).length,
    tasks: tasksDue,
    projects: data.projects.filter(isOpen).length,
    documents: data.docs.filter((d) => d.status !== 'Sent' && data.projects.some((p) => p.id === d.projectId && isOpen(p))).length,
    contacts: data.contacts.length,
    companies: data.companies.length,
    selection: data.selections.length,
  }

  async function onImport(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const imported = await readImport(file)
      if (window.confirm('Replace everything in this tracker with the contents of this file?')) {
        store.replace(imported)
      }
    } catch (err) {
      window.alert(`Could not import: ${err.message}`)
    }
  }

  const classes = ['page-wrapper', collapsed && 'nav-collapsed', mobileOpen && 'nav-mobile-open'].filter(Boolean).join(' ')

  return (
    <StoreContext.Provider value={store}>
      <div className={classes}>
        <aside className="page-sidebar">
          <a href="#/" className="page-logo">
            <span className="logo-mark">RQ</span>
            <span className="logo-text">
              RFQ Tracker<small>Quotation management</small>
            </span>
          </a>
          {/* Any link clicked in the menu closes it on phones. */}
          <nav className="nav-menu" onClick={(e) => e.target.closest('a, button') && setMobileOpen(false)}>
            <div className="nav-title">Navigation</div>
            <ul>
              {NAV.map(([key, label, icon]) => (
                <li key={key}>
                  <a href={`#/${key}`} className={section === key ? 'active' : undefined} title={label}>
                    <Icon name={icon} size={17} />
                    <span className="nav-link-text">{label}</span>
                    {counts[key] > 0 && (
                      <span className={key === 'home' || key === 'tasks' ? 'nav-badge danger' : 'nav-badge'}>{counts[key]}</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
            <div className="nav-title">Data</div>
            <ul>
              <li>
                <button onClick={() => exportData(data)} title="Export a backup">
                  <Icon name="download" size={17} />
                  <span className="nav-link-text">Export backup</span>
                </button>
              </li>
              <li>
                <button onClick={() => fileInput.current.click()} title="Import a backup">
                  <Icon name="upload" size={17} />
                  <span className="nav-link-text">Import backup</span>
                </button>
              </li>
            </ul>
          </nav>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </aside>
        <div className="nav-backdrop" onClick={() => setMobileOpen(false)} />

        <div className="page-content-wrapper">
          <header className="page-header">
            <button
              className="header-icon"
              aria-label="Toggle menu"
              onClick={() => (window.innerWidth < 992 ? setMobileOpen((o) => !o) : setCollapsed((c) => !c))}
            >
              <Icon name="menu" size={18} />
            </button>
            <GlobalSearch />
            <div className="header-right">
              <span className="header-date">
                <Icon name="calendar" size={14} />
                {new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
              <TeamMenu />
            </div>
          </header>

          <main className="page-content">
            <Page key={`${section}/${id}`} section={section} id={id} />
          </main>

          <footer className="page-footer">
            <span>{new Date().getFullYear()} © RFQ Tracker</span>
            <span className="muted">Saved in this browser · export regularly to back up</span>
          </footer>
        </div>
      </div>
    </StoreContext.Provider>
  )
}

// Search box in the top bar: finds projects and contacts from any page.
function GlobalSearch() {
  const { data } = useStoreContext()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const q = query.trim()
  const projects = q
    ? data.projects.filter((p) => matches(p, q, ['ref', 'name', 'client'])).slice(0, 6)
    : []
  const companies = q ? data.companies.filter((c) => matches(c, q, ['name', 'accountType', 'city'])).slice(0, 4) : []
  const contacts = q ? data.contacts.filter((c) => matches(c, q, ['name', 'company', 'email'])).slice(0, 4) : []

  function go(path) {
    navigate(path)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="header-search" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Icon name="search" size={15} />
      <input
        type="search"
        placeholder="Search projects, companies, contacts"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
          if (e.key === 'Enter' && projects[0]) go(`projects/${projects[0].id}`)
        }}
      />
      {open && q && (
        <div className="search-results">
          {projects.length + companies.length + contacts.length === 0 && <div className="search-empty">No matches</div>}
          {projects.length > 0 && <div className="search-group">Projects</div>}
          {projects.map((p) => (
            <button key={p.id} onClick={() => go(`projects/${p.id}`)}>
              <Icon name="folder" size={14} />
              <span>
                {projectTitle(p)}
                {p.client && <small>{p.client}</small>}
              </span>
            </button>
          ))}
          {companies.length > 0 && <div className="search-group">Companies</div>}
          {companies.map((c) => (
            <button key={c.id} onClick={() => go(`companies/${c.id}`)}>
              <Icon name="list" size={14} />
              <span>
                {c.name}
                {c.accountType && <small>{c.accountType}</small>}
              </span>
            </button>
          ))}
          {contacts.length > 0 && <div className="search-group">Contacts</div>}
          {contacts.map((c) => (
            <button key={c.id} onClick={() => go(`contacts/${c.id}`)}>
              <Icon name="user" size={14} />
              <span>
                {c.name}
                {c.company && <small>{c.company}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default App
