import { useEffect, useState } from 'react'
import { getJSON } from './api'
import { Icon } from './icons'
import { Avatar } from './ui'
import { Logo } from './Login'
import Files from './Files'
import Activity from './Activity'
import Admin from './Admin'

const VIEWS = {
  files: ['Fichiers', 'Vos fichiers', 'Déposez, partagez, retrouvez. Chaque fichier vit sur trois machines.'],
  activity: ['Activité', 'Activité', 'Ce qui s\'est passé sur votre compte et sur le système.'],
  admin: ['Administration', 'Administration', 'Les machines, les comptes, le journal complet.'],
}

export default function Shell({ me, logout }) {
  const [view, setView] = useState('files')
  const [search, setSearch] = useState('')
  const [nodes, setNodes] = useState({})

  useEffect(() => {
    const load = () => getJSON('/nodes').then(setNodes).catch(() => {})
    load()
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [])

  const online = Object.values(nodes).filter(Boolean).length
  const total = Object.keys(nodes).length
  const health = !total ? 'wait' : online === total ? 'ok' : online >= 3 ? 'warn' : 'bad'
  const keys = Object.keys(VIEWS).filter(k => k !== 'admin' || me.admin)
  const [, title, subtitle] = VIEWS[view]

  return <div className="app">
    <div className="sky app-sky" aria-hidden="true" />
    <header className="topnav">
      <div className="topnav-start">
        <Logo />
        <span className={'health ' + health} title="État des nœuds de stockage">
          <i />{total ? `${online}/${total} nœuds` : '…'}
        </span>
      </div>
      <nav className="pillnav" aria-label="Navigation">
        {keys.map(k => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}
          aria-current={view === k ? 'page' : undefined}>{VIEWS[k][0]}</button>)}
      </nav>
      <div className="topnav-end">
        <div className="user-pill">
          <Avatar name={me.name} size={28} />
          <span>{me.name}</span>
          <button onClick={logout} title="Se déconnecter" aria-label="Se déconnecter"><Icon name="logout" size={16} /></button>
        </div>
      </div>
    </header>

    <main className="page">
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {view === 'files' && <label className="search">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Rechercher un fichier" value={search} onChange={e => setSearch(e.target.value)} aria-label="Rechercher un fichier" />
        </label>}
      </div>
      {view === 'files' && <Files me={me} search={search} nodes={nodes} />}
      {view === 'activity' && <Activity me={me} />}
      {view === 'admin' && me.admin && <Admin />}
    </main>
  </div>
}
