
import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '@/lib/queryClient'

export interface Notification {
  id: string
  title: string
  message: string
  type: 'warning' | 'info' | 'error' | 'success'
  timestamp: Date
  read: boolean
}

export function useNotifications() {
  const [localNotifications, setLocalNotifications] = useState<Notification[]>([])

  // Fetch notifications from API
  const { data: apiNotifications = [], refetch } = useQuery({
    queryKey: ['/api/notifications'],
    queryFn: () => apiRequest('/api/notifications'),
    refetchInterval: 60000, // Refetch every minute
  })

  // Combine API notifications with local ones
  const notifications = [...apiNotifications, ...localNotifications]

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date()
    }
    setLocalNotifications(prev => [newNotification, ...prev])
  }, [])

  const markAsRead = useCallback((id: string) => {
    setLocalNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    )
  }, [])

  const markAllAsRead = useCallback(() => {
    setLocalNotifications(prev => 
      prev.map(n => ({ ...n, read: true }))
    )
  }, [])

  const deleteNotification = useCallback((id: string) => {
    setLocalNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  // Refresh notifications when needed
  const refreshNotifications = useCallback(() => {
    refetch()
  }, [refetch])

  return {
    notifications,
    addNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refreshNotifications
  }
}
