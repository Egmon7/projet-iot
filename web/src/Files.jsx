import { useCallback, useEffect, useRef, useState } from 'react'
import { api, fmtSize, getJSON, MAX_SIZE, nodeLabel, uploadFile } from './api'
import { FileBadge, Icon } from './icons'
import { Avatar, Empty, Modal, Switch, useToast } from './ui'
import FileDrawer from './FileDrawer'

const FILTERS = [['all', 'Tous'], ['mine', 'Les miens'], ['shared', 'Partagés avec moi']]

export function Stat({ label, value, hint, tone = '' }) {
  return <div className={'stat ' + tone}>
    <small>{tone && <i className="tone-dot" />}{label}</small>
    <strong>{value}</strong>
    {hint && <span>{hint}</span>}
  </div>
}

export function CopyDots({ copies, nodes }) {
  return <span className="copy-dots" title={copies.length ? 'Copies : ' + copies.map(nodeLabel).join(', ') : 'Aucune copie'}>
    {Object.keys(nodes).map(n => <i key={n} className={(copies.includes(n) ? 'has' : '') + (nodes[n] ? '' : ' off')} />)}
    <span>{copies.filter(n => nodes[n]).length}/3</span>
  </span>
}

export default function Files({ me, search, nodes }) {
  const toast = useToast()
  const [files, setFiles] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [sharing, setSharing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [uploads, setUploads] = useState([])
  const [drag, setDrag] = useState(false)
  const input = useRef()

  const load = useCallback(() => getJSON('/files?search=' + encodeURIComponent(search))
    .then(f => { setFiles(f); setError('') })
    .catch(e => setError(e.message)), [search])

  useEffect(() => {
    load()
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [load])

  async function send(fileList, target) {
    for (const file of fileList) {
      if (file.size > MAX_SIZE) { toast(`« ${file.name} » dépasse 100 Mo`, 'error'); continue }
      const id = Math.random()
      setUploads(u => [...u, { id, name: target ? target.name : file.name, p: 0, size: file.size }])
      const body = new FormData()
      body.append('file', file)
      if (target) { body.append('file_id', target.id); body.append('base_version', target.version) }
      try {
        await uploadFile(body, p => setUploads(u => u.map(x => (x.id === id ? { ...x, p } : x))))
        toast(target ? `Version ${target.version + 1} de « ${target.name} » enregistrée` : `« ${file.name} » envoyé et répliqué`, 'success')
      } catch (e) {
        toast(`${file.name} : ${e.message}`, 'error')
      } finally {
        setUploads(u => u.filter(x => x.id !== id))
        load()
      }
    }
  }

  async function download(f) {
    try {
      const blob = await (await api('/files/' + f.id)).blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = f.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch (e) { toast(e.message, 'error') }
  }

  async function remove(f) {
    try {
      await api('/files/' + f.id, { method: 'DELETE' })
      toast(`« ${f.name} » supprimé`, 'success')
      setDeleting(null)
      setOpenId(null)
      load()
    } catch (e) { toast(e.message, 'error') }
  }

  const all = files || []
  const mine = all.filter(f => f.owner === me.name)
  const list = all.filter(f => filter === 'all' || (filter === 'mine') === (f.owner === me.name))
  const used = mine.reduce((s, f) => s + f.size, 0)
  const healthy = all.filter(f => f.copies.filter(n => nodes[n]).length >= 3).length
  const online = Object.values(nodes).filter(Boolean).length
  const total = Object.keys(nodes).length || 4
  const open = all.find(f => f.id === openId)

  return <>
    <section className="stats">
      <Stat label="Fichiers" value={files ? all.length : '—'} hint={`${mine.length} à vous, ${all.length - mine.length} partagés`} />
      <Stat label="Espace utilisé" value={fmtSize(used)} hint={`${fmtSize(used * 3)} sur les nœuds`} />
      <Stat label="Nœuds en ligne" value={`${online}/${total}`} tone={online === total ? 'ok' : online >= 3 ? 'warn' : 'bad'}
        hint={online === total ? 'Tout fonctionne' : 'Réparation en cours'} />
      <Stat label="Copies complètes" value={files ? `${healthy}/${all.length}` : '—'}
        tone={!all.length || healthy === all.length ? 'ok' : 'warn'} hint="fichiers avec 3 copies saines" />
    </section>

    <section className="card">
      <div className="card-head">
        <div><h2>Grappe de stockage</h2><p className="muted">Chaque fichier est copié sur 3 des 4 nœuds. Vérification toutes les 5 s.</p></div>
      </div>
      <div className="node-grid">
        {Object.entries(nodes).map(([n, up]) => <div key={n} className={'node ' + (up ? 'up' : 'down')}>
          <span className="node-icon"><Icon name="server" /></span>
          <div>
            <strong>{nodeLabel(n)}</strong>
            <span className="node-state"><i className="dot" />{up ? 'En ligne' : 'Hors ligne'}</span>
          </div>
          <span className="node-count" title="Copies de vos fichiers sur ce nœud">{all.filter(f => f.copies.includes(n)).length}</span>
        </div>)}
      </div>
    </section>

    <section
      className={'dropzone' + (drag ? ' drag' : '')}
      onDragOver={e => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); send([...e.dataTransfer.files]) }}
    >
      <span className="drop-icon"><Icon name="upload" size={18} /></span>
      <div>
        <strong>Glissez vos fichiers ici</strong>
        <p className="muted">ou <button className="link" onClick={() => input.current.click()}>parcourez votre ordinateur</button> · 100 Mo maximum par fichier</p>
      </div>
      <input ref={input} type="file" multiple hidden onChange={e => { send([...e.target.files]); e.target.value = '' }} />
      {uploads.length > 0 && <ul className="uploads">
        {uploads.map(u => <li key={u.id}>
          <FileBadge name={u.name} />
          <div>
            <div className="up-line"><span>{u.name}</span><small>{u.p < 1 ? `${Math.round(u.p * 100)} %` : 'Réplication sur les nœuds…'}</small></div>
            <div className={'progress' + (u.p >= 1 ? ' busy' : '')}><span style={{ width: `${Math.max(4, u.p * 100)}%` }} /></div>
          </div>
        </li>)}
      </ul>}
    </section>

    <section className="card">
      <div className="card-head">
        <div><h2>Fichiers</h2><p className="muted">{list.length} élément{list.length > 1 ? 's' : ''}{search && ` pour « ${search} »`}</p></div>
        <div className="chips" role="tablist">
          {FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
      </div>
      {error && <p className="banner danger"><Icon name="alert" size={16} />{error}</p>}
      {files === null ? <div className="skeleton-list">{[0, 1, 2].map(i => <div key={i} className="skeleton" />)}</div>
        : list.length === 0 ? <Empty icon={search ? 'search' : filter === 'shared' ? 'inbox' : 'folder'}
          title={search ? 'Aucun résultat' : filter === 'shared' ? 'Rien de partagé avec vous' : 'Aucun fichier pour l\'instant'}
          text={search ? 'Essayez un autre nom.' : filter === 'shared' ? 'Les fichiers que d\'autres partagent avec vous apparaîtront ici.' : 'Déposez votre premier fichier dans la zone ci-dessus.'} />
        : <div className="table-wrap"><table className="files">
          <thead><tr><th>Nom</th><th>Propriétaire</th><th>Taille</th><th>Copies</th><th className="right">Actions</th></tr></thead>
          <tbody>{list.map(f => <tr key={f.id} onClick={() => setOpenId(f.id)} tabIndex={0} onKeyDown={e => e.key === 'Enter' && setOpenId(f.id)}>
            <td><div className="file-cell"><FileBadge name={f.name} /><div><strong>{f.name}</strong><small className="muted">Version {f.version}</small></div></div></td>
            <td><div className="owner"><Avatar name={f.owner} size={24} />{f.owner === me.name ? 'Vous' : f.owner}</div></td>
            <td className="muted nowrap">{fmtSize(f.size)}</td>
            <td><CopyDots copies={f.copies} nodes={nodes} /></td>
            <td className="right nowrap" onClick={e => e.stopPropagation()}>
              <button className="icon-btn" title="Télécharger" aria-label="Télécharger" onClick={() => download(f)}><Icon name="download" /></button>
              {f.can_share && <button className="icon-btn" title="Partager" aria-label="Partager" onClick={() => setSharing(f)}><Icon name="share" /></button>}
              {f.can_delete && <button className="icon-btn danger" title="Supprimer" aria-label="Supprimer" onClick={() => setDeleting(f)}><Icon name="trash" /></button>}
              <button className="icon-btn" title="Détails" aria-label="Détails" onClick={() => setOpenId(f.id)}><Icon name="more" /></button>
            </td>
          </tr>)}</tbody>
        </table></div>}
    </section>

    {open && <FileDrawer file={open} me={me} nodes={nodes} onClose={() => setOpenId(null)} onChanged={load}
      onDownload={() => download(open)} onShare={() => setSharing(open)} onDelete={() => setDeleting(open)}
      onNewVersion={fl => send(fl, open)} />}
    {sharing && <ShareModal file={sharing} onClose={() => setSharing(null)} onDone={() => { setSharing(null); load() }} />}
    {deleting && <Modal title="Supprimer ce fichier ?" icon="trash" tone="danger" onClose={() => setDeleting(null)}
      footer={<><button className="btn" onClick={() => setDeleting(null)}>Annuler</button>
        <button className="btn danger" onClick={() => remove(deleting)}>Supprimer</button></>}>
      <p>« <strong>{deleting.name}</strong> » disparaîtra de la liste de tous les utilisateurs. Ses copies seront effacées des nœuds après 2 minutes.</p>
    </Modal>}
  </>
}

function ShareModal({ file, onClose, onDone }) {
  const toast = useToast()
  const [user, setUser] = useState('')
  const [canWrite, setCanWrite] = useState(false)
  const [canDelete, setCanDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (!user.trim()) return
    setBusy(true)
    try {
      await api(`/files/${file.id}/share`, { method: 'POST', body: JSON.stringify({ user: user.trim(), can_write: canWrite, can_delete: canDelete }) })
      toast(`« ${file.name} » partagé avec ${user.trim()}`, 'success')
      onDone()
    } catch (err) { toast(err.message, 'error'); setBusy(false) }
  }
  return <Modal title={`Partager « ${file.name} »`} icon="share" onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Annuler</button>
      <button className="btn primary" form="share-form" disabled={busy || !user.trim()}>Partager</button></>}>
    <form id="share-form" onSubmit={submit} className="stack">
      <label className="field">
        <span>Nom de l'utilisateur</span>
        <input autoFocus placeholder="bob" value={user} onChange={e => setUser(e.target.value)} />
      </label>
      <div className="switches">
        <Switch label="Lecture" hint="Toujours autorisée" checked disabled onChange={() => {}} />
        <Switch label="Modification" hint="Envoyer de nouvelles versions, restaurer" checked={canWrite} onChange={setCanWrite} />
        <Switch label="Suppression" hint="Supprimer le fichier pour tout le monde" checked={canDelete} onChange={setCanDelete} />
      </div>
    </form>
  </Modal>
}
