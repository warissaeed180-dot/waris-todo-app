import { useEffect, useState } from 'react'
import Create from './create'

const API_URL = import.meta.env.PROD ? '/api' : 'http://localhost:5000'

function Home() {
  const [todos, setTodos] = useState([])
  const [editingId, setEditingId] = useState(null)
const [editTitle, setEditTitle] = useState('')
const [editDescription, setEditDescription] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  useEffect(() => {
    fetchTodos()
  }, [])

const fetchTodos = async (pageNumber = page) => {
  try {
    const response = await fetch(`${API_URL}/todos?page=${pageNumber}&limit=6`)
    if (!response.ok) throw new Error('Could not load todos')
    const data = await response.json()
 setTodos(data.todos || [])
    setTotalPages(data.totalPages)
    setPage(data.currentPage)
  } catch (error) {
    console.error(error)
  }
}

const addTodo = async (title, description, priority, status) => {
  try {
    const response = await fetch(`${API_URL}/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, priority, status })
    })
    if (!response.ok) throw new Error('Could not add todo')
    const todo = await response.json()
    fetchTodos(1)
  } catch (error) {
    console.error(error)
  }
}

const updateTodo = async (id) => {
  const title = editTitle.trim()
  const description = editDescription.trim()
  if (!title || !description) {
    alert('Title and Description are required')
    return
  }

  try {
    const response = await fetch(`${API_URL}/update/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description })
    })
    if (!response.ok) throw new Error('Could not update todo')
    const updatedTodo = await response.json()
    setTodos((currentTodos) =>
      currentTodos.map((todo) => (todo._id === id ? updatedTodo : todo))
    )
    setEditingId(null)
    setEditTitle('')
    setEditDescription('')
  } catch (error) {
    console.error(error)
  }
}
  const deleteTodo = async (id) => {
    try {
      const response = await fetch(`${API_URL}/delete/${id}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error('Could not delete todo')
      setTodos((currentTodos) => currentTodos.filter((todo) => todo._id !== id))
    } catch (error) {
      console.error(error)
    }
  }
const startEditing = (todo) => {
  setEditingId(todo._id)
  setEditTitle(todo.title)
  setEditDescription(todo.description || '')
}

  return (
  <main className="todo-app">
      <h1> Waris Todo List</h1>
      <Create onAdd={addTodo} />

      {todos.length === 0 ? (
        <h2 className="empty-state">No Record</h2>
      ) : (
        todos.map((todo) => (
          <div className="todo-item" key={todo._id}>
            <input
  type="checkbox"
  onChange={(event) => {
    setTodos((currentTodos) =>
      currentTodos.map((item) =>
        item._id === todo._id
          ? { ...item, completed: event.target.checked }
          : item
      )
    )
  }}
/>
            {editingId === todo._id ? (
<div className="todo-text">
  <input
    type="text"
    className="edit-input"
    value={editTitle}
    onChange={(event) => setEditTitle(event.target.value)}
    onKeyDown={(event) => {
      if (event.key === 'Enter') updateTodo(todo._id)
      if (event.key === 'Escape') setEditingId(null)
    }}
    autoFocus
  />
  <input
    type="text"
    className="edit-input"
    value={editDescription}
    onChange={(event) => setEditDescription(event.target.value)}
    onKeyDown={(event) => {
      if (event.key === 'Enter') updateTodo(todo._id)
      if (event.key === 'Escape') setEditingId(null)
    }}
  />
</div>
            ) : (
          <div className="todo-text">
  <span
    className="todo-title"
    style={{
      textDecoration: todo.completed ? 'line-through' : 'none'
    }}
  >
    {todo.title}
  </span>
{todo.description ? (
  <p className="todo-description">{todo.description}</p>
) : null}
<div className="badges">
  <span className={`badge priority-${todo.priority || 'normal'}`}>
    {todo.priority || 'normal'}
  </span>
  <span className="badge status-badge">
    {todo.status || 'pending'}
  </span>
</div>
</div>
)}
            <div className="todo-actions">
              {editingId === todo._id ? (
                <button type="button" onClick={() => updateTodo(todo._id)}>
                  Save
                </button>
              ) : (
                <button type="button" onClick={() => startEditing(todo)}>
                  Update
                </button>
              )}
              <button type="button" className="delete-button" onClick={() => deleteTodo(todo._id)}>
                Delete
              </button>
            </div>
          </div>
        ))
      )}
      <div className="pagination">
  <button
    type="button"
    disabled={page === 1}
    onClick={() => fetchTodos(page - 1)}
  >
    Previous
  </button>
  <span> Page {page} of {totalPages} </span>
  <button
    type="button"
    disabled={page === totalPages}
    onClick={() => fetchTodos(page + 1)}
  >
    Next
  </button>
</div>
    </main>
  )
}

export default Home