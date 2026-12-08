import { useState } from 'react'
import {
  QUIET_DAYS,
  alerts,
  byNewest,
  companyProjects,
  daysQuiet,
  daysUntil,
  dueLevel,
  isMine,
  isOpen,
  isOpenLead,
  lastActivity,
  money,
  nameOf,
  openTasks,
  projectTitle,
  relDays,
  slug,
  urgency,
} from '../format.js'
import { STATUSES, exportData, lastBackup, sampleData, useStoreContext } from '../store.js'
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

      <BackupReminder />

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
          <AccountFollowUps />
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

// How often to nudge for a backup while data only lives in this browser.
const BACKUP_EVERY_DAYS = 7

function BackupReminder() {
  const { data } = useStoreContext()
  const [, setExported] = useState(0)
  const last = lastBackup()
  const age = last ? -daysUntil(last) : null
  if (age !== null && age < BACKUP_EVERY_DAYS) return null
  return (
    <div className="backup-reminder">
      <Icon name="download" size={16} />
      <span>
        {age === null ? 'You have not exported a backup from this browser yet.' : `Your last backup was ${relDays(last)}.`} Your data only lives in
        this browser, so export a backup regularly.
      </span>
      <button className="btn btn-primary btn-xs" onClick={() => {
          exportData(data)
          setExported((n) => n + 1)
        }}>
        Export backup now
      </button>
    </div>
  )
}

// What needs doing on accounts: tasks due this week, leads whose RFQ is expected soon, and
// active accounts with open projects that have gone quiet. With a current user picked, only
// theirs (and unassigned ones) are shown.
function AccountFollowUps() {
  const { data, currentUser } = useStoreContext()
  const tasks = openTasks(data, (t) => isMine(t, currentUser) && t.dueDate && daysUntil(t.dueDate) <= 7)
  const leads = data.leads
    .filter((l) => isOpenLead(l) && isMine(l, currentUser) && l.expectedDate && daysUntil(l.expectedDate) <= 14)
    .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate))
  const quiet = data.companies.filter((c) => {
    if ((c.status || 'Active') !== 'Active' || !isMine(c, currentUser) || !companyProjects(data, c.id).some(isOpen)) return false
    const days = daysQuiet(data, c.id)
    return days === null || days >= QUIET_DAYS
  })
  const total = tasks.length + leads.length + quiet.length
  const companyName = (id) => nameOf(data.companies, id)
  return (
    <Panel title={`${currentUser ? 'My follow-ups' : 'Follow-ups'} (${total})`} icon="users" flush toolbar={<a href="#/tasks" className="small">All tasks</a>}>
      {total === 0 ? (
        <Empty>No tasks due this week and no accounts going quiet.</Empty>
      ) : (
        <ul className="attention-list">
          {tasks.map((t) => (
            <li key={t.id} className={`attention-item ${dueLevel(t.dueDate)}`}>
              <a href={t.companyId ? `#/companies/${t.companyId}` : t.projectId ? `#/projects/${t.projectId}` : '#/tasks'}>
                <div className="attention-head">
                  <strong>{t.text}</strong>
                  <span className="muted small">{nameOf(data.team, t.ownerId)}</span>
                </div>
                <span className={`alert-text ${dueLevel(t.dueDate)}`}>
                  {[companyName(t.companyId), `due ${relDays(t.dueDate)}`].filter(Boolean).join(' · ')}
                </span>
              </a>
            </li>
          ))}
          {leads.map((l) => (
            <li key={l.id} className={`attention-item ${dueLevel(l.expectedDate)}`}>
              <a href="#/leads">
                <div className="attention-head">
                  <strong>{l.name}</strong>
                  <span className="badge lead-badge">Lead</span>
                </div>
                <span className={`alert-text ${dueLevel(l.expectedDate)}`}>
                  {[companyName(l.companyId), `RFQ expected ${relDays(l.expectedDate)}`, money(l.value)].filter(Boolean).join(' · ')}
                </span>
              </a>
            </li>
          ))}
          {quiet.map((c) => {
            const days = daysQuiet(data, c.id)
            return (
              <li key={c.id} className="attention-item soon">
                <a href={`#/companies/${c.id}`}>
                  <div className="attention-head">
                    <strong>{c.name}</strong>
                    <span className="muted small">{nameOf(data.team, c.ownerId)}</span>
                  </div>
                  <span className="alert-text soon">
                    {days === null ? 'No contact logged yet' : `No contact for ${days} days`}, has open projects
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
