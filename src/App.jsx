import { useEffect, useMemo, useState } from 'react'
import {
  AlarmClock,
  Bell,
  CalendarClock,
  Check,
  Circle,
  Filter,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import './App.css'

const STORAGE_KEY = 'reminder.todos.v1'

const priorityLabels = {
  high: '高',
  medium: '中',
  low: '低',
}

const initialForm = {
  title: '',
  note: '',
  dueAt: '',
  priority: 'medium',
}

function getInitialTodos() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

function formatDueTime(value) {
  if (!value) return '未设置提醒'

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function getStatus(todo) {
  if (todo.done) return 'done'
  if (!todo.dueAt) return 'open'
  return new Date(todo.dueAt).getTime() < Date.now() ? 'overdue' : 'open'
}

function App() {
  const [todos, setTodos] = useState(getInitialTodos)
  const [form, setForm] = useState(initialForm)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [notifiedIds, setNotifiedIds] = useState(() => new Set())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
  }, [todos])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now()

      todos.forEach((todo) => {
        if (
          todo.done ||
          !todo.dueAt ||
          notifiedIds.has(todo.id) ||
          new Date(todo.dueAt).getTime() > now
        ) {
          return
        }

        setNotifiedIds((current) => new Set(current).add(todo.id))

        if (Notification.permission === 'granted') {
          new Notification('待办事项提醒', {
            body: todo.title,
          })
          return
        }

        window.alert(`提醒：${todo.title}`)
      })
    }, 30000)

    return () => window.clearInterval(timer)
  }, [notifiedIds, todos])

  const stats = useMemo(() => {
    return todos.reduce(
      (result, todo) => {
        result.total += 1
        if (todo.done) result.done += 1
        if (getStatus(todo) === 'overdue') result.overdue += 1
        return result
      },
      { total: 0, done: 0, overdue: 0 },
    )
  }, [todos])

  const filteredTodos = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return todos
      .filter((todo) => {
        const status = getStatus(todo)
        if (filter === 'active') return status === 'open'
        if (filter === 'done') return status === 'done'
        if (filter === 'overdue') return status === 'overdue'
        return true
      })
      .filter((todo) => {
        if (!normalizedQuery) return true
        return `${todo.title} ${todo.note}`.toLowerCase().includes(normalizedQuery)
      })
      .sort((a, b) => {
        if (!a.dueAt && !b.dueAt) return b.createdAt - a.createdAt
        if (!a.dueAt) return 1
        if (!b.dueAt) return -1
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
      })
  }, [filter, query, todos])

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function requestNotificationPermission() {
    if (!('Notification' in window)) {
      window.alert('当前浏览器不支持桌面通知。')
      return
    }

    if (Notification.permission === 'default') {
      await Notification.requestPermission()
    }
  }

  function addTodo(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') || '').trim()

    if (!title) return

    setTodos((current) => [
      {
        id: crypto.randomUUID(),
        title,
        note: String(data.get('note') || '').trim(),
        dueAt: String(data.get('dueAt') || ''),
        priority: String(data.get('priority') || 'medium'),
        done: false,
        createdAt: Date.now(),
      },
      ...current,
    ])
    setForm(initialForm)
  }

  function toggleTodo(id) {
    setTodos((current) =>
      current.map((todo) =>
        todo.id === id ? { ...todo, done: !todo.done } : todo,
      ),
    )
  }

  function deleteTodo(id) {
    setTodos((current) => current.filter((todo) => todo.id !== id))
    setNotifiedIds((current) => {
      const next = new Set(current)
      next.delete(id)
      return next
    })
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">React 待办提醒</p>
            <h1>今天要做的事</h1>
          </div>
          <button
            className="notify-button"
            type="button"
            onClick={requestNotificationPermission}
            title="开启浏览器通知"
            aria-label="开启浏览器通知"
          >
            <Bell size={18} />
            通知
          </button>
        </header>

        <section className="summary-grid" aria-label="待办统计">
          <div className="summary-item">
            <span>全部</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="summary-item">
            <span>已完成</span>
            <strong>{stats.done}</strong>
          </div>
          <div className="summary-item danger">
            <span>已逾期</span>
            <strong>{stats.overdue}</strong>
          </div>
        </section>

        <form className="todo-form" onSubmit={addTodo}>
          <label className="field wide">
            <span>待办事项</span>
            <input
              name="title"
              value={form.title}
              onChange={(event) => updateForm('title', event.target.value)}
              placeholder="例如：17:30 前提交周报"
            />
          </label>
          <label className="field">
            <span>提醒时间</span>
            <input
              name="dueAt"
              type="datetime-local"
              value={form.dueAt}
              onChange={(event) => updateForm('dueAt', event.target.value)}
            />
          </label>
          <label className="field">
            <span>优先级</span>
            <select
              name="priority"
              value={form.priority}
              onChange={(event) => updateForm('priority', event.target.value)}
            >
              <option value="high">高优先级</option>
              <option value="medium">中优先级</option>
              <option value="low">低优先级</option>
            </select>
          </label>
          <label className="field note-field">
            <span>备注</span>
            <textarea
              name="note"
              value={form.note}
              onChange={(event) => updateForm('note', event.target.value)}
              placeholder="可选，写下地点、材料或下一步"
            />
          </label>
          <button className="add-button" type="submit">
            <Plus size={20} />
            添加
          </button>
        </form>

        <section className="controls" aria-label="筛选和搜索">
          <div className="search-box">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索待办或备注"
            />
          </div>
          <div className="filter-group" aria-label="状态筛选">
            <Filter size={17} />
            {[
              ['all', '全部'],
              ['active', '进行中'],
              ['overdue', '逾期'],
              ['done', '完成'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? 'active' : ''}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="todo-list" aria-label="待办列表">
          {filteredTodos.length === 0 ? (
            <div className="empty-state">
              <CalendarClock size={36} />
              <p>暂无匹配的待办事项</p>
            </div>
          ) : (
            filteredTodos.map((todo) => {
              const status = getStatus(todo)

              return (
                <article
                  className={`todo-item ${status} priority-${todo.priority}`}
                  key={todo.id}
                >
                  <button
                    className="complete-button"
                    type="button"
                    onClick={() => toggleTodo(todo.id)}
                    title={todo.done ? '标记为未完成' : '标记为完成'}
                    aria-label={todo.done ? '标记为未完成' : '标记为完成'}
                  >
                    {todo.done ? <Check size={18} /> : <Circle size={18} />}
                  </button>
                  <div className="todo-content">
                    <div className="todo-heading">
                      <h2>{todo.title}</h2>
                      <span>{priorityLabels[todo.priority]}</span>
                    </div>
                    {todo.note ? <p>{todo.note}</p> : null}
                    <div className="todo-meta">
                      <AlarmClock size={16} />
                      <time>{formatDueTime(todo.dueAt)}</time>
                      {status === 'overdue' ? <strong>逾期</strong> : null}
                    </div>
                  </div>
                  <button
                    className="delete-button"
                    type="button"
                    onClick={() => deleteTodo(todo.id)}
                    title="删除待办"
                    aria-label="删除待办"
                  >
                    <Trash2 size={18} />
                  </button>
                </article>
              )
            })
          )}
        </section>
      </section>
    </main>
  )
}

export default App
