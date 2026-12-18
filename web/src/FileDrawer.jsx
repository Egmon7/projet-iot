import { useCallback, useEffect, useRef, useState } from 'react'
import { api, fmtSize, getJSON, nodeLabel } from './api'
import { FileBadge, Icon } from './icons'
import { Avatar, Drawer, useToast } from './ui'

export default function FileDrawer({ file, me, nodes, onClose, onChanged, onDownload, onShare, onDelete, onNewVersion }) {
  const toast = useToast()
  const [history, setHistory] = useState(null)
  const [check, setCheck] = useState(null) // resultat du bouton Verifier
  const [checking, setChecking] = useState(false)
  const input = useRef()

  const load = useCallback(() => getJSON(`/files/${file.id}/history`).then(setHistory).catch(e => toast(e.message, 'error')), [file.id, toast])
  useEffect(() => { load() }, [load, file.version])
  useEffect(() => { setCheck(null) }, [file.id, file.version])

  async function verify() {
    setChecking(true)
    try {
      const r = await (await api(`/files/${file.id}/verify`, { method: 'POST' })).json()
      setCheck(r)
      const bad = Object.values(r).filter(ok => !ok).length
      toast(bad ? `${bad} copie(s) en défaut : elles seront refaites automatiquement` : 'Toutes les copies sont saines', bad ? 'error' : 'success')
      onChanged()
    } catch (e) { toast(e.message, 'error') } finally { setChecking(false) }
  }

  async function restore(v) {
    try {
      await api(`/files/${file.id}/restore/${v}`, { method: 'POST' })
      toast(`Version ${v} restaurée (nouvelle version ${file.version + 1})`, 'success')
      onChanged()
    } catch (e) { toast(e.message, 'error') }
  }

  async function revoke(user) {
    try {
      await api(`/files/${file.id}/share/${encodeURIComponent(user)}`, { method: 'DELETE' })
      toast(`Partage retiré à ${user}`, 'success')
      load()
      onChanged()
    } catch (e) { toast(e.message, 'error') }
  }

  const status = n => {
    if (check && n in check) return check[n] ? ['ok', 'Copie saine'] : ['bad', 'Copie en défaut']
    if (!file.copies.includes(n)) return ['none', 'Pas de copie']
    return nodes[n] ? ['ok', 'Copie présente'] : ['off', 'Nœud hors ligne']
  }

  return <Drawer onClose={onClose}>
    <header className="drawer-head">
      <FileBadge name={file.name} large />
      <div>
        <h2>{file.name}</h2>
        <p className="muted">Version {file.version} · {fmtSize(file.size)}</p>
      </div>
      <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="x" /></button>
    </header>

    <div className="drawer-actions">
      <button className="btn primary" onClick={onDownload}><Icon name="download" size={16} />Télécharger</button>
      {file.can_write && <button className="btn" onClick={() => input.current.click()}><Icon name="filePlus" size={16} />Nouvelle version</button>}
      {file.can_share && <button className="btn" onClick={onShare}><Icon name="share" size={16} />Partager</button>}
      {file.can_delete && <button className="btn danger ghost" onClick={onDelete}><Icon name="trash" size={16} />Supprimer</button>}
      <input ref={input} type="file" hidden onChange={e => { onNewVersion([...e.target.files]); e.target.value = '' }} />
    </div>

    <div className="drawer-body">
      <section>
        <h3>Informations</h3>
        <dl className="props">
          <dt>Propriétaire</dt><dd><span className="owner"><Avatar name={file.owner} size={20} />{file.owner === me.name ? 'Vous' : file.owner}</span></dd>
          <dt>Vos droits</dt><dd className="pills">
            <span className="pill ok">Lecture</span>
            <span className={'pill ' + (file.can_write ? 'ok' : 'muted')}>Modification</span>
            <span className={'pill ' + (file.can_delete ? 'ok' : 'muted')}>Suppression</span>
          </dd>
          <dt>Empreinte SHA-256</dt><dd><code className="hash" title={file.sha}>{file.sha.slice(0, 16)}…{file.sha.slice(-8)}</code></dd>
        </dl>
      </section>

      <section>
        <div className="section-head">
          <h3>Copies sur les nœuds</h3>
          <button className="btn sm" onClick={verify} disabled={checking}>
            {checking ? <span className="spinner sm" /> : <Icon name="shieldCheck" size={15} />}Vérifier l'intégrité
          </button>
        </div>
        <div className="replicas">
          {Object.keys(nodes).map(n => {
            const [s, label] = status(n)
            return <div key={n} className={'replica ' + s}>
              <Icon name="server" size={16} /><strong>{nodeLabel(n)}</strong><span>{label}</span>
            </div>
          })}
        </div>
      </section>

      <section>
        <h3>Historique des versions</h3>
        {!history ? <div className="skeleton" /> : <ol className="timeline">
          {history.versions.map(v => <li key={v.version} className={v.version === file.version ? 'current' : ''}>
            <span className="tl-dot" />
            <div className="tl-body">
              <strong>Version {v.version}</strong>
              {v.version === file.version && <span className="pill ok">Actuelle</span>}
              <small className="muted">{fmtSize(v.size)} · <code>{v.sha.slice(0, 10)}</code></small>
            </div>
            {v.version !== file.version && file.can_write &&
              <button className="btn sm ghost" onClick={() => restore(v.version)}><Icon name="history" size={14} />Restaurer</button>}
          </li>)}
        </ol>}
      </section>

      {file.can_share && <section>
        <div className="section-head">
          <h3>Partagé avec</h3>
          <button className="btn sm" onClick={onShare}><Icon name="share" size={14} />Ajouter</button>
        </div>
        {!history ? null : history.shares.length === 0 ? <p className="muted">Ce fichier n'est partagé avec personne.</p>
          : <ul className="share-list">{history.shares.map(u => <li key={u}>
            <span className="owner"><Avatar name={u} size={26} />{u}</span>
            <button className="btn sm ghost danger" onClick={() => revoke(u)}>Retirer</button>
          </li>)}</ul>}
      </section>}
    </div>
  </Drawer>
}
