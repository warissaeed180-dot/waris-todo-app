import { useState } from 'react'
import './App.css'
import Home from './home'
import Auth from './auth'

function App() {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user')
    return savedUser ? JSON.parse(savedUser) : null
  })

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  if (!user) {
    return <Auth onLogin={setUser} />
  }

  return (
    <div>
      <Home user={user} onLogout={handleLogout} />
    </div>
  )
}

export default App