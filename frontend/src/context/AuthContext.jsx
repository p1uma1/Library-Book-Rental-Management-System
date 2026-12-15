import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, authService } from '../services/api'

const AuthContext = createContext(null)

function readSavedUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY)
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    return raw && token ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser)

  const persistSession = useCallback((sessionUser, token) => {
    const normalizedUser = {
      id: sessionUser.id || sessionUser._id,
      name: sessionUser.name,
      email: sessionUser.email,
    }
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(normalizedUser))
    localStorage.setItem(AUTH_TOKEN_KEY, token)
    setUser(normalizedUser)
    return normalizedUser
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_USER_KEY)
    localStorage.removeItem(AUTH_TOKEN_KEY)
    setUser(null)
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      logout()
    }
    window.addEventListener('library:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('library:unauthorized', handleUnauthorized)
    }
  }, [logout])

  const login = async (credentials) => {
    const { user: loggedInUser, token } = await authService.login(credentials)
    return persistSession(loggedInUser, token)
  }

  const register = async (details) => {
    const { user: registeredUser, token } = await authService.register(details)
    return persistSession(registeredUser, token)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
