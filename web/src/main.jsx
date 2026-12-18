import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import '@fontsource-variable/geist'
import './style.css'
import { getJSON, hasToken, setOnExpired, setToken } from './api'
import { ToastProvider } from './ui'
import Login from './Login'
import Shell from './Shell'

function App() {
  const [logged, setLogged] = useState(hasToken())
  const [me, setMe] = useState(null)
  const logout = () => { setToken(null); setMe(null); setLogged(false) }
  setOnExpired(logout)

  useEffect(() => {
    if (!logged) return
    let stop = false
    const ask = () => getJSON('/me').then(m => !stop && setMe(m)).catch(() => !stop && setTimeout(ask, 2000))
    ask()
    return () => { stop = true }
  }, [logged])

  return <ToastProvider>
    {!logged ? <Login onDone={() => setLogged(true)} />
      : me ? <Shell me={me} logout={logout} />
      : <div className="splash"><span className="spinner" /></div>}
  </ToastProvider>
}

createRoot(document.getElementById('root')).render(<App />)
