import { useState } from 'react'

function Create({ onAdd }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('normal')
  const [status, setStatus] = useState('pending')

  const handleAdd = () => {
    const titleValue = title.trim()
    const descriptionValue = description.trim()
    if (!titleValue || !descriptionValue) {
      alert('Title and Description are required')
      return
    }
    onAdd(titleValue, descriptionValue, priority, status)
    setTitle('')
    setDescription('')
    setPriority('normal')
    setStatus('pending')
  }

  return (
    <div className="create_form">
      <input
        type="text"
        placeholder="Enter Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <input
        type="text"
        placeholder="Enter Description"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') handleAdd()
        }}
      />
      <select value={priority} onChange={(event) => setPriority(event.target.value)}>
        <option value="high">High</option>
        <option value="normal">Normal</option>
        <option value="low">Low</option>
      </select>
      <select value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="pending">Pending</option>
        <option value="in-progress">In Progress</option>
        <option value="completed">Completed</option>
      </select>
      <button type="button" className="button" onClick={handleAdd}>
        Add
      </button>
    </div>
  )
}

export default Create