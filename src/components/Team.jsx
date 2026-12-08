import { useState } from 'react'
import { initials } from '../format.js'
import { useStoreContext } from '../store.js'
import { Icon } from './icons.jsx'
import { Modal } from './ui.jsx'

// Top-bar button showing who is using this browser; opens the team list.
export function TeamMenu() {
  const { currentUser } = useStoreContext()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="header-user" onClick={() => setOpen(true)} title="Team and who is using this browser">
        <span className="avatar avatar-sm">{currentUser ? initials(currentUser.name) : <Icon name="user" size={14} />}</span>
        <span className="header-user-name">{currentUser ? currentUser.name : 'Who are you?'}</span>
      </button>
      {open && (
        <Modal title="Team" onClose={() => setOpen(false)}>
          <TeamList />
        </Modal>
      )}
    </>
  )
}

function TeamList() {
  const { data, save, remove, currentUser, setCurrentUser } = useStoreContext()
  const [name, setName] = useState('')

  function add(e) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    const id = save('team', { name: clean })
    if (!currentUser) setCurrentUser(id)
    setName('')
  }

  return (
    <div className="team-list">
      <p className="muted small">
        Add everyone who uses this tracker, then pick yourself. Your name is stamped on what you log, and "My accounts"
        shows the companies you own.
      </p>
      {data.team.length === 0 ? (
        <p className="muted">No one added yet. Start with your own name.</p>
      ) : (
        <ul>
          {data.team.map((u) => (
            <li key={u.id} className={currentUser?.id === u.id ? 'me' : undefined}>
              <span className="avatar avatar-sm">{initials(u.name)}</span>
              <span className="team-name">{u.name}</span>
              {currentUser?.id === u.id ? (
                <span className="badge badge-main">This is me</span>
              ) : (
                <button className="btn btn-default btn-xs" onClick={() => setCurrentUser(u.id)}>
                  This is me
                </button>
              )}
              <button
                className="btn btn-outline-danger btn-xs"
                title={`Remove ${u.name}`}
                onClick={() => {
                  if (!window.confirm(`Remove ${u.name}? Their accounts will have no owner.`)) return
                  if (currentUser?.id === u.id) setCurrentUser('')
                  remove('team', u.id)
                }}
              >
                <Icon name="trash" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="team-add" onSubmit={add}>
        <input className="form-control" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <button type="submit" className="btn btn-success">
          <Icon name="plus" size={14} /> Add
        </button>
      </form>
    </div>
  )
}
