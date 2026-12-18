// Acces a l'API du serveur central (via Nginx, sous /api)
let token = sessionStorage.getItem('token')
let onExpired = () => {}

export const hasToken = () => !!token
export const setOnExpired = f => { onExpired = f }
export function setToken(t) {
  token = t
  if (t) sessionStorage.setItem('token', t)
  else sessionStorage.removeItem('token')
}

function errorText(status, detail) {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return 'Données invalides'
  if (status === 413) return 'Fichier trop volumineux (100 Mo maximum)'
  if (status >= 500) return 'Serveur indisponible, réessayez'
  return 'Requête refusée'
}

export async function api(path, options = {}) {
  const headers = { ...options.headers }
  if (token) headers.Authorization = `Bearer ${token}`
  if (typeof options.body === 'string') headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch('/api' + path, { ...options, headers })
  } catch {
    throw new Error('Serveur injoignable')
  }
  if (r.status === 401 && token) onExpired() // jeton expire : retour a l'ecran de connexion
  if (!r.ok) {
    const e = await r.json().catch(() => ({}))
    throw new Error(errorText(r.status, e.detail))
  }
  return r
}

export const getJSON = async path => (await api(path)).json()

// Envoi avec suivi de progression (fetch ne sait pas suivre l'envoi)
export function uploadFile(form, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('POST', '/api/files')
    if (token) x.setRequestHeader('Authorization', 'Bearer ' + token)
    x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total)
    x.onload = () => {
      if (x.status === 401 && token) onExpired()
      if (x.status >= 200 && x.status < 300) return resolve(JSON.parse(x.responseText))
      let detail
      try { detail = JSON.parse(x.responseText).detail } catch { /* reponse non JSON (Nginx) */ }
      reject(new Error(errorText(x.status, detail)))
    }
    x.onerror = () => reject(new Error('Serveur injoignable'))
    x.send(form)
  })
}

export const MAX_SIZE = 100 * 1024 * 1024

export function fmtSize(b) {
  if (b == null) return '—'
  const u = ['o', 'Ko', 'Mo', 'Go', 'To']
  let i = 0
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++ }
  return `${b.toFixed(b < 10 && i ? 1 : 0)} ${u[i]}`
}

export function fmtAgo(seconds) {
  const d = Date.now() / 1000 - seconds
  if (d < 45) return "à l'instant"
  if (d < 3600) return `il y a ${Math.round(d / 60)} min`
  if (d < 86400) return `il y a ${Math.round(d / 3600)} h`
  return new Date(seconds * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export const nodeLabel = n => n.replace(/^node(\d+)$/, 'Nœud $1')
