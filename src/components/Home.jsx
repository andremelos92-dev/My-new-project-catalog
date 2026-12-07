import { alerts, byNewest, isOpen, lastActivity, money, nameOf, projectTitle, relDays, slug, urgency } from '../format.js'
import { STATUSES, sampleData, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { NewProjectButton } from './Projects.jsx'
import { AlertList, ProjectTable, StatusBadge, Timeline } from './sections.jsx'
import { Empty, PageHeader, Panel } from './ui.jsx'

const sum = (list) => list.reduce((s, p) => s + (p.value || 0), 0)

export function Home() {
  const { data, replace } = useStoreContext()
  const open = data.projects.filter(isOpen)
  const ranked = [...open].sort((a, b) => urgency(a, data) - urgency(b, data))
  const urgent = ranked.filter((p) => urgency(p, data) <= 2)
  const rest = ranked.filter((p) => urgency(p, data) > 2)
  const preparing = open.filter((p) => ['New RFQ', 'Preparing'].includes(p.status))
  const waiting = open.filter((p) => ['Submitted', 'Negotiating'].includes(p.status))
  const won = data.projects.filter((p) => p.status === 'Won')
  const lost = data.projects.filter((p) => p.status === 'Lost')
  const recent = [...data.activities].sort(byNewest).slice(0, 8)

  if (data.projects.length === 0) {
    return (
      <>
        <PageHeader icon="dashboard" title="Dashboard" subtitle="Welcome" crumbs={[['Dashboard']]} />
        <Panel title="Getting started" icon="home" className="welcome">
          <p>
            Add each RFQ as it comes in. For every project you can track the client contact, the documents you need to
            send (RFQ form, technical and commercial proposals, quotes) and what you have done so far. The dashboard then
            shows what needs doing.
          </p>
          <p className="muted">Everything is saved in this browser. Use Export backup in the sidebar to back it up.</p>
          <div className="btn-row">
            <NewProjectButton />
            <button className="btn btn-default" onClick={() => replace(sampleData())}>
              Load sample data
            </button>
          </div>
        </Panel>
      </>
    )
  }

  return (
    <>
      <PageHeader icon="dashboard" title="Dashboard" subtitle="What needs doing today" crumbs={[['Dashboard']]}>
        <NewProjectButton />
      </PageHeader>

      <div className="tiles">
        <Tile color="danger" icon="alert" label="Needs attention" value={urgent.length} note={`of ${open.length} open projects`} href="#/projects" />
        <Tile color="primary" icon="edit" label="Preparing" value={preparing.length} note={`${money(sum(preparing))} to quote`} href="#/projects" />
        <Tile color="warning" icon="send" label="Waiting on client" value={waiting.length} note={`${money(sum(waiting))} quoted`} href="#/projects" />
        <Tile color="success" icon="trophy" label="Won" value={won.length} note={`${money(sum(won))}${winRate(won, lost)}`} href="#/projects" />
      </div>

      <div className="dashboard-grid">
        <Panel title={`Needs attention (${urgent.length})`} icon="alert" flush>
          {urgent.length === 0 ? (
            <Empty>Nothing urgent. Every open project is on track.</Empty>
          ) : (
            <ul className="attention-list">
              {urgent.map((p) => (
                <AttentionItem key={p.id} project={p} />
              ))}
            </ul>
          )}
        </Panel>

        <div className="stack">
          <Panel title="Pipeline by status" icon="dashboard">
            <Pipeline projects={data.projects} />
          </Panel>
          <Panel title="Recent activity" icon="clock">
            {recent.length === 0 ? <Empty>Nothing logged yet.</Empty> : <Timeline items={recent} showProject />}
          </Panel>
        </div>
      </div>

      {rest.length > 0 && (
        <Panel title={`Other open projects (${rest.length})`} icon="folder" flush>
          <ProjectTable projects={rest} />
        </Panel>
      )}
    </>
  )
}

function winRate(won, lost) {
  const decided = won.length + lost.length
  return decided ? ` · ${Math.round((won.length / decided) * 100)}% win rate` : ''
}

function Tile({ color, icon, label, value, note, href }) {
  return (
    <a href={href} className={`tile tile-${color}`}>
      <div className="tile-body">
        <span className="tile-value">{value}</span>
        <span className="tile-label">{label}</span>
        <span className="tile-note">{note}</span>
      </div>
      <Icon name={icon} size={56} className="tile-icon" />
    </a>
  )
}

function AttentionItem({ project }) {
  const { data } = useStoreContext()
  const last = lastActivity(data, project.id)
  const level = alerts(project, data)[0]?.level
  return (
    <li className={`attention-item ${level}`}>
      <a href={`#/projects/${project.id}`}>
        <div className="attention-head">
          <strong>{projectTitle(project)}</strong>
          <StatusBadge status={project.status} />
        </div>
        <span className="muted small">{[project.client, nameOf(data.contacts, project.contactId)].filter(Boolean).join(' · ')}</span>
        <AlertList items={alerts(project, data)} />
        {last && (
          <span className="muted small">
            Last: {last.text} ({relDays(last.date)})
          </span>
        )}
      </a>
    </li>
  )
}

// One bar per status, as a share of all projects, with the quoted value.
function Pipeline({ projects }) {
  const max = Math.max(1, ...STATUSES.map((s) => projects.filter((p) => p.status === s).length))
  return (
    <ul className="pipeline">
      {STATUSES.map((s) => {
        const list = projects.filter((p) => p.status === s)
        return (
          <li key={s}>
            <div className="pipeline-label">
              <span>{s}</span>
              <span className="muted">
                {list.length}
                {sum(list) > 0 && ` · ${money(sum(list))}`}
              </span>
            </div>
            <div className="progress">
              <div className={`progress-bar status-${slug(s)}`} style={{ width: `${(list.length / max) * 100}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
