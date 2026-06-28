import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000'

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')
  const [authMode, setAuthMode] = useState('login')

  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const [tasks, setTasks] = useState([])

  // Global auth/create/refresh loading
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('todo')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState(2)

  // Per-task loading states for pro-level UX
  const [savingTasks, setSavingTasks] = useState(() => new Set())
  const [deletingTasks, setDeletingTasks] = useState(() => new Set())

  const columns = useMemo(() => {
    return [
      { key: 'todo', label: 'To do' },
      { key: 'in-progress', label: 'In progress' },
      { key: 'done', label: 'Done' },
    ]
  }, [])

  function normalizePriority(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return 2
    return Math.min(5, Math.max(1, n))
  }

  async function api(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    }

    if (token) headers.Authorization = `Bearer ${token}`

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })

    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const msg = data?.error || 'Request failed'
      throw new Error(msg)
    }
    return data
  }

  async function handleAuth(e) {
    e.preventDefault()
    setError('')

    const payload =
      authMode === 'signup'
        ? { email, username, password }
        : { email, password }

    try {
      setLoading(true)
      const data = await fetch(`${API_BASE}/api/auth/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then(async (r) => {
        const d = await r.json().catch(() => null)
        if (!r.ok) throw new Error(d?.error || 'Auth failed')
        return d
      })

      localStorage.setItem('token', data.token)
      setToken(data.token)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadTasks() {
    if (!token) return
    try {
      setError('')
      const data = await api('/api/tasks')
      setTasks(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    if (!token) return
    const t = setTimeout(() => {
      loadTasks()
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  async function handleCreateTask(e) {
    e.preventDefault()
    setError('')

    const cleanedTitle = String(title).trim()
    const cleanedPriority = normalizePriority(priority)

    if (!cleanedTitle) {
      setError('Title is required')
      return
    }

    try {
      setLoading(true)
      const payload = {
        title: cleanedTitle,
        description,
        status,
        dueDate: dueDate ? dueDate : null,
        priority: cleanedPriority,
      }
      await api('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      setTitle('')
      setDescription('')
      setStatus('todo')
      setDueDate('')
      setPriority(2)
      await loadTasks()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function updateTask(id, updates) {
    setError('')
    if (savingTasks.has(id)) return

    setSavingTasks((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })

    try {
      await api(`/api/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      })
      await loadTasks()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingTasks((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  async function deleteTask(id) {
    setError('')
    if (deletingTasks.has(id)) return

    setDeletingTasks((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })

    try {
      await api(`/api/tasks/${id}`, { method: 'DELETE' })
      await loadTasks()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingTasks((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  function logout() {
    localStorage.removeItem('token')
    setToken('')
    setTasks([])
    setError('')
    setSavingTasks(new Set())
    setDeletingTasks(new Set())
  }

  function columnTasks(columnKey) {
    return tasks.filter((t) => t.status === columnKey)
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1>Task Manager</h1>
        {token ? (
          <div className="top-actions">
            <button className="btn" onClick={logout} disabled={loading}>
              Logout
            </button>
            <button
              className="btn secondary"
              onClick={loadTasks}
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        ) : null}
      </header>

      {!token ? (
        <main className="main">
          <div className="auth-card">
            <div className="segmented">
              <button
                className={authMode === 'login' ? 'seg active' : 'seg'}
                onClick={() => setAuthMode('login')}
                type="button"
                disabled={loading}
              >
                Login
              </button>
              <button
                className={authMode === 'signup' ? 'seg active' : 'seg'}
                onClick={() => setAuthMode('signup')}
                type="button"
                disabled={loading}
              >
                Sign up
              </button>
            </div>

            {error ? <p className="error">{error}</p> : null}

            <form onSubmit={handleAuth} className="form">
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </label>

              {authMode === 'signup' ? (
                <label>
                  Username
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    disabled={loading}
                  />
                </label>
              ) : null}

              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </label>

              <button className="btn primary" type="submit" disabled={loading}>
                {loading ? 'Please wait...' : authMode === 'signup' ? 'Create account' : 'Login'}
              </button>
            </form>
          </div>
        </main>
      ) : (
        <main className="main">
          <section className="create-card">
            <h2>Create task</h2>
            {error ? <p className="error">{error}</p> : null}
            <form onSubmit={handleCreateTask} className="form grid">
              <label className="span-2">
                Title
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  disabled={loading}
                />
              </label>
              <label className="span-2">
                Description
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional"
                  disabled={loading}
                />
              </label>
              <label>
                Status
                <select value={status} onChange={(e) => setStatus(e.target.value)} disabled={loading}>
                  <option value="todo">todo</option>
                  <option value="in-progress">in-progress</option>
                  <option value="done">done</option>
                </select>
              </label>
              <label>
                Priority (1-5)
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  disabled={loading}
                />
              </label>
              <label>
                Due date
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={loading}
                />
              </label>

              <button className="btn primary" type="submit" disabled={loading}>
                {loading ? 'Saving...' : 'Add task'}
              </button>
            </form>
          </section>

          <section className="board">
            <h2>Your tasks</h2>
            <div className="columns">
              {columns.map((c) => {
                const list = columnTasks(c.key)
                return (
                  <div key={c.key} className="column">
                    <div className="column-head">{c.label}</div>
                    {list.length === 0 ? (
                      <div className="column-empty">No tasks here yet.</div>
                    ) : null}

                    {list.map((t) => {
                      const isSaving = savingTasks.has(t._id)
                      const isDeleting = deletingTasks.has(t._id)

                      return (
                        <div key={t._id} className="task">
                          <div className="task-top">
                            <strong>{t.title}</strong>
                            <button
                              className="icon-btn"
                              onClick={() => deleteTask(t._id)}
                              disabled={isDeleting || isSaving || loading}
                            >
                              {isDeleting ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
                          {t.description ? <p className="task-desc">{t.description}</p> : null}
                          <div className="meta">
                            <span className="pill">Priority: {t.priority}</span>
                            {t.dueDate ? (
                              <span className="pill">Due: {new Date(t.dueDate).toLocaleDateString()}</span>
                            ) : null}
                          </div>
                          <div className="task-actions">
                            <select
                              value={t.status}
                              onChange={(e) => updateTask(t._id, { status: e.target.value })}
                              disabled={isSaving || isDeleting || loading}
                              aria-busy={isSaving}
                            >
                              <option value="todo">todo</option>
                              <option value="in-progress">in-progress</option>
                              <option value="done">done</option>
                            </select>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </section>
        </main>
      )}
    </div>
  )
}

export default App


