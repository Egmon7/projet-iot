import { useEffect, useState } from 'react'
import { fmtAgo, getJSON, nodeLabel } from './api'
import { Icon } from './icons'
import { Empty } from './ui'

// Traduit une ligne du journal en [icone, phrase, ton]
export function describe(e, names = {}) {
  const file = names[e.target] ? `« ${names[e.target]} »` : 'un fichier'
  const a = e.action
  if (a === 'inscription') return ['user', 'a créé son compte', '']
  if (a === 'connexion') return ['lock', "s'est connecté", '']
  if (a === 'echec de connexion') return ['alert', 'échec de connexion', 'bad']
  if (a === 'envoi') return ['upload', `a envoyé ${file}`, 'brand']
  if (a === 'telechargement') return ['download', `a téléchargé ${file}`, '']
  if (a === 'suppression') return ['trash', `a supprimé ${file}`, 'bad']
  if (a === 'replication') return ['refresh', `copie refaite sur le ${nodeLabel(e.target)}`, 'ok']
  if (a === 'copie corrompue') return ['alert', `copie abîmée écartée sur le ${nodeLabel(e.target)}`, 'bad']
  if (a === 'acces refuse') return ['ban', `accès refusé à ${file}`, 'bad']
  if (a === 'suspension modifiee') return ['ban', `a modifié la suspension de ${e.target}`, 'warn']
  if (a.startsWith('partage avec ')) return ['share', `a partagé ${file} avec ${a.slice(13)}`, 'brand']
  if (a.startsWith('partage retire a ')) return ['share', `a retiré le partage de ${file} à ${a.slice(17)}`, 'warn']
  if (a.startsWith('restauration')) return ['history', `a restauré ${file} (${a.replace('restauration de la ', '')})`, 'brand']
  return ['activity', a, '']
}

export function Timeline({ events, names }) {
  return <ol className="feed">{events.map((e, i) => {
    const [icon, text, tone] = describe(e, names)
    return <li key={i}>
      <span className={'feed-icon ' + tone}><Icon name={icon} size={15} /></span>
      <p><strong>{e.user === 'systeme' ? 'Système' : e.user}</strong> {text}</p>
      <time className="muted" title={new Date(e.at * 1000).toLocaleString('fr-FR')}>{fmtAgo(e.at)}</time>
    </li>
  })}</ol>
}

export default function Activity() {
  const [events, setEvents] = useState(null)
  const [names, setNames] = useState({})
  useEffect(() => {
    const load = () => {
      getJSON('/audit').then(setEvents).catch(() => {})
      getJSON('/files').then(fs => setNames(Object.fromEntries(fs.map(f => [f.id, f.name])))).catch(() => {})
    }
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [])
  return <section className="card">
    <div className="card-head"><div><h2>Journal d'activité</h2><p className="muted">Vos 30 derniers événements et ceux du système.</p></div></div>
    {!events ? <div className="skeleton-list">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton" />)}</div>
      : events.length ? <Timeline events={events} names={names} />
      : <Empty icon="activity" title="Aucune activité" text="Vos actions apparaîtront ici." />}
  </section>
}
