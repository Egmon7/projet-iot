import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Icon } from './icons'

// ---------- Notifications ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((text, kind = 'info') => {
    const id = Math.random()
    setItems(l => [...l.slice(-3), { id, text, kind }])
    setTimeout(() => setItems(l => l.filter(t => t.id !== id)), 4500)
  }, [])
  const icon = { error: 'alert', success: 'check', info: 'info' }
  return <ToastCtx.Provider value={push}>
    {children}
    <div className="toasts" role="status" aria-live="polite">
      {items.map(t => <div key={t.id} className={'toast ' + t.kind}>
        <span className="toast-icon"><Icon name={icon[t.kind]} size={16} /></span>
        <span>{t.text}</span>
      </div>)}
    </div>
  </ToastCtx.Provider>
}

// ---------- Fenetres ----------
function useEscape(onClose) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
}

export function Modal({ title, icon, tone, onClose, children, footer }) {
  useEscape(onClose)
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <header>
        {icon && <span className={'modal-icon ' + (tone || '')}><Icon name={icon} /></span>}
        <h3>{title}</h3>
        <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="x" /></button>
      </header>
      <div className="modal-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </div>
  </div>
}

export function Drawer({ onClose, children }) {
  useEscape(onClose)
  return <div className="overlay drawer-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <aside className="drawer" role="dialog" aria-modal="true">{children}</aside>
  </div>
}

// ---------- Petits elements ----------
export function Avatar({ name, size = 32 }) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
  return <span className="avatar" style={{ width: size, height: size, background: `hsl(${h} 62% 52%)`, fontSize: size * 0.42 }}
    aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
}

export function Switch({ checked, onChange, label, hint, disabled }) {
  return <label className={'switch-row' + (disabled ? ' disabled' : '')}>
    <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    <span className="switch" aria-hidden="true" />
  </label>
}

export function Empty({ icon, title, text, children }) {
  return <div className="empty">
    <span className="empty-icon"><Icon name={icon} size={28} /></span>
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {children}
  </div>
}
