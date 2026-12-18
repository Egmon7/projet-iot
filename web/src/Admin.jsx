import { useEffect, useState } from 'react'
import { api, getJSON, nodeLabel } from './api'
import { Icon } from './icons'
import { Avatar, useToast } from './ui'
import { Timeline } from './Activity'
import { Stat } from './Files'

export default function Admin() {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = () => getJSON('/admin/overview').then(d => { setData(d); setError('') }).catch(e => setError(e.message))

  useEffect(() => {
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [])

  async function toggle(u) {
    try {
      await api(`/admin/users/${encodeURIComponent(u.name)}/toggle`, { method: 'POST' })
      toast(u.suspended ? `${u.name} est réactivé` : `${u.name} est suspendu`, 'success')
      load()
    } catch (e) { toast(e.message, 'error') }
  }

  if (error && !data) return <p className="banner danger"><Icon name="alert" size={16} />{error}</p>
  if (!data) return <div className="skeleton-list">{[0, 1, 2].map(i => <div key={i} className="skeleton tall" />)}</div>

  const users = data.users.filter(u => u.name !== 'admin')
  const totalCopies = data.nodes.reduce((s, n) => s + n.copies, 0) || 1
  const online = data.nodes.filter(n => n.online).length

  return <>
    <section className="stats">
      <Stat label="Nœuds en ligne" value={`${online}/${data.nodes.length}`} tone={online === data.nodes.length ? 'ok' : 'warn'} />
      <Stat label="Copies stockées" value={data.nodes.reduce((s, n) => s + n.copies, 0)} hint="toutes versions confondues" />
      <Stat label="Fichiers à réparer" value={data.weak.length} tone={data.weak.length ? 'warn' : 'ok'} hint="moins de 3 copies" />
      <Stat label="Comptes" value={users.length} hint={`${users.filter(u => u.suspended).length} suspendu(s)`} />
    </section>

    <section className="card">
      <div className="card-head"><div><h2>Nœuds de stockage</h2><p className="muted">Répartition des copies et espace disque libre.</p></div></div>
      <div className="admin-nodes">
        {data.nodes.map(n => <div key={n.name} className={'admin-node ' + (n.online ? 'up' : 'down')}>
          <div className="an-head">
            <span className="node-icon"><Icon name="server" /></span>
            <strong>{nodeLabel(n.name)}</strong>
            <span className={'pill ' + (n.online ? 'ok' : 'bad')}>{n.online ? 'En ligne' : 'Hors ligne'}</span>
          </div>
          <div className="an-metric"><span>{n.copies} copie{n.copies > 1 ? 's' : ''}</span><small className="muted">{Math.round(n.copies / totalCopies * 100)} %</small></div>
          <div className="progress"><span style={{ width: `${n.copies / totalCopies * 100}%` }} /></div>
          <small className="muted">{n.free === null ? 'Espace disque injoignable' : `${(n.free / 1e9).toFixed(1)} Go libres`}</small>
        </div>)}
      </div>
    </section>

    <div className="two-cols">
      <section className="card">
        <div className="card-head"><div><h2>État de la réplication</h2></div></div>
        {data.weak.length === 0
          ? <p className="banner ok"><Icon name="check" size={16} />Tous les fichiers ont leurs 3 copies.</p>
          : <><p className="banner warn"><Icon name="alert" size={16} />{data.weak.length} fichier(s) sous le seuil de 3 copies, réparation automatique en cours.</p>
            <ul className="weak-list">{data.weak.map((f, i) => <li key={i}><span>{f.name}</span><span className={'pill ' + (f.copies < 2 ? 'bad' : 'warn')}>{f.copies}/3</span></li>)}</ul></>}
      </section>

      <section className="card">
        <div className="card-head"><div><h2>Comptes</h2><p className="muted">Un compte suspendu perd tout accès immédiatement.</p></div></div>
        {users.length === 0 ? <p className="muted">Aucun compte pour l'instant.</p>
          : <ul className="user-list">{users.map(u => <li key={u.name}>
            <span className="owner"><Avatar name={u.name} size={30} /><strong>{u.name}</strong></span>
            <span className={'pill ' + (u.suspended ? 'bad' : 'ok')}>{u.suspended ? 'Suspendu' : 'Actif'}</span>
            <button className={'btn sm ' + (u.suspended ? '' : 'danger ghost')} onClick={() => toggle(u)}>{u.suspended ? 'Réactiver' : 'Suspendre'}</button>
          </li>)}</ul>}
      </section>
    </div>

    <section className="card">
      <div className="card-head"><div><h2>Journal complet</h2><p className="muted">Les 50 derniers événements, tous comptes confondus.</p></div></div>
      <Timeline events={data.audit} />
    </section>
  </>
}
