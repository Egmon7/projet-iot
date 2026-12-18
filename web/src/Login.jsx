import { useState } from 'react'
import { api, setToken } from './api'
import { Icon } from './icons'

export function Logo() {
  return <span className="logo"><Icon name="cloud" size={20} /><span>DFS</span></span>
}

const greeting = () => { const h = new Date().getHours(); return h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour' }

export default function Login({ onDone }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const register = mode === 'register'
  const switchTo = m => { setMode(m); setError('') }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!/^[A-Za-z0-9_]{3,30}$/.test(name)) return setError('Nom : 3 à 30 caractères (lettres, chiffres ou _).')
    if (password.length < 8) return setError('Mot de passe : 8 caractères minimum.')
    setBusy(true)
    const body = JSON.stringify({ name, password })
    try {
      if (register) await api('/register', { method: 'POST', body })
      const { token } = await (await api('/login', { method: 'POST', body })).json()
      setToken(token)
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <div className="hero">
    <div className="sky" aria-hidden="true" />

    <header className="topnav">
      <Logo />
      <nav className="pillnav" aria-label="Accès">
        <button className={!register ? 'on' : ''} onClick={() => switchTo('login')}>Connexion</button>
        <button className={register ? 'on' : ''} onClick={() => switchTo('register')}>Inscription</button>
      </nav>
      <div className="topnav-end">
        <button className="cta" onClick={() => switchTo(register ? 'login' : 'register')}>
          {register ? 'J\'ai déjà un compte' : 'Créer un compte'}
        </button>
      </div>
    </header>

    <h1 className="hero-title">Vos fichiers.<br />Jamais perdus.</h1>

    <div className="stage">
      <div className="arc" aria-hidden="true" />
      <div className="float f1 soft" aria-hidden="true"><small>Nœud 4</small><b>en réserve</b></div>
      <div className="float f2" aria-hidden="true"><small>Copies saines</small><b>3 / 3</b></div>
      <div className="float f3 soft" aria-hidden="true"><small>Empreinte</small><b>SHA-256</b></div>
      <div className="float f4" aria-hidden="true"><small>Panne réparée en</small><b>14 s</b></div>

      <form className="auth-card" onSubmit={submit} noValidate>
        <p className="eyebrow">{register ? 'Nouveau compte' : greeting()}</p>
        <h2>{register ? <>Trois copies,<br />dès le premier fichier.</> : <>Vos fichiers<br />vous attendent.</>}</h2>
        <label className="field">
          <span>Nom d'utilisateur</span>
          <input autoFocus autoComplete="username" placeholder="alice" value={name} onChange={e => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Mot de passe</span>
          <div className="pw">
            <input type={show ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'}
              placeholder="8 caractères minimum" value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
              <Icon name={show ? 'eyeOff' : 'eye'} size={16} /></button>
          </div>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="cta block" disabled={busy}>
          {busy && <span className="spinner sm" />}{register ? 'Créer mon compte' : 'Se connecter'}
        </button>
      </form>
    </div>

    <p className="hero-foot">Chaque fichier est copié sur trois machines. Si l'une tombe, rien n'est perdu.</p>
  </div>
}
