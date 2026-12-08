import { useState } from 'react'
import { taskFields } from '../forms.js'
import { daysUntil, dueLevel, isMine, nameOf, projectTitle, relDays, shortDate } from '../format.js'
import { today, useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { CreateButton, Empty, PageHeader, Panel, RecordActions } from './ui.jsx'

// Ticking a task off logs it on its company or project, so the history shows it was done.
function useTaskActions() {
  const { save, remove } = useStoreContext()
  return {
    toggle(task) {
      if (task.done) {
        save('tasks', { id: task.id, done: false, doneDate: '' })
        return
      }
      save('tasks', { id: task.id, done: true, doneDate: today() })
      if (task.projectId || task.companyId) {
        const link = task.projectId ? { projectId: task.projectId } : { companyId: task.companyId }
        save('activities', { ...link, type: 'Note', date: today(), text: `Done: ${task.text}.` })
      }
    },
    remove: (task) => remove('tasks', task.id),
  }
}

function TaskRow({ task, showLinks = true }) {
  const { data, save } = useStoreContext()
  const actions = useTaskActions()
  const company = showLinks && data.companies.find((c) => c.id === task.companyId)
  const project = showLinks && data.projects.find((p) => p.id === task.projectId)
  const owner = nameOf(data.team, task.ownerId)
  const level = task.done ? '' : dueLevel(task.dueDate)
  return (
    <li className={`task-row${task.done ? ' done' : ''}`}>
      <input type="checkbox" checked={Boolean(task.done)} onChange={() => actions.toggle(task)} aria-label={`Mark "${task.text}" done`} />
      <div className="task-main">
        <span className="task-text">{task.text}</span>
        <span className="task-meta">
          {task.dueDate && (
            <span className={level ? `alert-text ${level}` : 'muted'}>
              <Icon name="calendar" size={11} /> {shortDate(task.dueDate)}
              {!task.done && ` (${relDays(task.dueDate)})`}
            </span>
          )}
          {owner && <span className="muted">{owner}</span>}
          {company && <a href={`#/companies/${company.id}`}>{company.name}</a>}
          {project && <a href={`#/projects/${project.id}`}>{projectTitle(project)}</a>}
          {task.done && task.doneDate && <span className="muted">done {shortDate(task.doneDate)}</span>}
        </span>
      </div>
      <RecordActions
        compact
        title="Task"
        fields={taskFields(data)}
        record={task}
        onSave={(values) => save('tasks', { id: task.id, ...values })}
        onDelete={() => actions.remove(task)}
      />
    </li>
  )
}

// Tasks for one company (or project), with a quick add. Done tasks fold away.
export function TaskPanel({ companyId, projectId }) {
  const { data, save, currentUser } = useStoreContext()
  const [showDone, setShowDone] = useState(false)
  const mine = data.tasks.filter((t) => (companyId ? t.companyId === companyId : t.projectId === projectId))
  const open = mine.filter((t) => !t.done).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
  const done = mine.filter((t) => t.done).sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''))
  return (
    <Panel
      title={`Tasks (${open.length})`}
      icon="check"
      toolbar={
        <CreateButton
          small
          label="Add task"
          fields={taskFields(data)}
          initial={{ companyId: companyId || '', projectId: projectId || '', ownerId: currentUser?.id || '' }}
          onCreate={(values) => save('tasks', { ...values, done: false })}
        />
      }
    >
      {open.length === 0 ? (
        <Empty>No open tasks. Add one so this account doesn't go quiet.</Empty>
      ) : (
        <ul className="task-list">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} showLinks={false} />
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <button className="link small" onClick={() => setShowDone((s) => !s)}>
            {showDone ? 'Hide' : 'Show'} {done.length} done
          </button>
          {showDone && (
            <ul className="task-list">
              {done.map((t) => (
                <TaskRow key={t.id} task={t} showLinks={false} />
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  )
}

const GROUPS = [
  ['overdue', 'Overdue', (n) => n < 0],
  ['today', 'Today', (n) => n === 0],
  ['week', 'Next 7 days', (n) => n > 0 && n <= 7],
  ['later', 'Later', (n) => n > 7],
]

// Every task, grouped by when it is due. "Mine" shows the current user's tasks and unassigned ones.
export function TaskList() {
  const { data, save, currentUser } = useStoreContext()
  const [who, setWho] = useState(currentUser ? 'mine' : 'all')
  const [state, setState] = useState('open')
  const shown = data.tasks.filter((t) => (who === 'all' || isMine(t, currentUser)) && (state === 'done' ? t.done : !t.done))

  const groups =
    state === 'done'
      ? [['done', 'Done', [...shown].sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''))]]
      : [
          ...GROUPS.map(([key, label, test]) => [
            key,
            label,
            shown.filter((t) => t.dueDate && test(daysUntil(t.dueDate))).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
          ]),
          ['none', 'No date', shown.filter((t) => !t.dueDate)],
        ]

  return (
    <>
      <PageHeader icon="check" title="Tasks" subtitle="Follow-ups and to-dos across all accounts" crumbs={[['Tasks']]}>
        <CreateButton
          label="New task"
          fields={taskFields(data)}
          initial={{ ownerId: currentUser?.id || '' }}
          onCreate={(values) => save('tasks', { ...values, done: false })}
        />
      </PageHeader>
      <ul className="nav-tabs">
        {[
          ['mine', currentUser ? `Mine (${currentUser.name})` : 'Mine'],
          ['all', 'Everyone'],
        ].map(([key, label]) => (
          <li key={key}>
            <button className={who === key ? 'active' : undefined} onClick={() => setWho(key)}>
              {label}
            </button>
          </li>
        ))}
        <li className="nav-tabs-gap" />
        {[
          ['open', 'Open'],
          ['done', 'Done'],
        ].map(([key, label]) => (
          <li key={key}>
            <button className={state === key ? 'active' : undefined} onClick={() => setState(key)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
      {!currentUser && who === 'mine' && (
        <p className="muted small">Pick who you are in the Team menu (top right) to see only your tasks.</p>
      )}
      {shown.length === 0 ? (
        <Panel title="Tasks" icon="check">
          <Empty>{state === 'done' ? 'Nothing ticked off yet.' : 'No open tasks. Nice.'}</Empty>
        </Panel>
      ) : (
        groups
          .filter(([, , list]) => list.length > 0)
          .map(([key, label, list]) => (
            <Panel key={key} title={`${label} (${list.length})`} icon={key === 'overdue' ? 'alert' : 'clock'} className={`task-group task-group-${key}`}>
              <ul className="task-list">
                {list.map((t) => (
                  <TaskRow key={t.id} task={t} />
                ))}
              </ul>
            </Panel>
          ))
      )}
    </>
  )
}
