
import { useState, useCallback, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Task } from '@shared/schema'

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

  // Fetch tasks to generate deadline notifications
  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ['/api/tasks'],
  })

  // Generate smart deadline notifications from tasks
  useEffect(() => {
    if (!tasks.length) return

    const now = new Date()
    const deadlineNotifications: Notification[] = []

    tasks.forEach(task => {
      if (task.status === 'completed' || task.status === 'submitted') return

      const dueDate = new Date(task.dueDate)
      const timeDiff = dueDate.getTime() - now.getTime()
      const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24))

      let notification: Notification | null = null

      if (daysDiff === 0) {
        // Due today
        notification = {
          id: `due-today-${task.id}`,
          title: 'Assignment Due Today!',
          message: `"${task.title}" is due today at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          type: 'error',
          timestamp: now,
          read: false
        }
      } else if (daysDiff === 1) {
        // Due tomorrow
        notification = {
          id: `due-tomorrow-${task.id}`,
          title: 'Assignment Due Tomorrow',
          message: `"${task.title}" is due tomorrow at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          type: 'warning',
          timestamp: now,
          read: false
        }
      } else if (daysDiff > 0 && daysDiff <= 3) {
        // Due in 2-3 days
        notification = {
          id: `due-soon-${task.id}`,
          title: `Assignment Due in ${daysDiff} days`,
          message: `"${task.title}" is due on ${dueDate.toLocaleDateString()} at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          type: 'info',
          timestamp: now,
          read: false
        }
      } else if (daysDiff < 0) {
        // Overdue
        const overdueDays = Math.abs(daysDiff)
        notification = {
          id: `overdue-${task.id}`,
          title: `Assignment Overdue!`,
          message: `"${task.title}" was due ${overdueDays} day${overdueDays > 1 ? 's' : ''} ago`,
          type: 'error',
          timestamp: now,
          read: false
        }
      }

      if (notification) {
        deadlineNotifications.push(notification)
      }
    })

    // Update local notifications with deadline notifications, preserving read status
    setLocalNotifications(prev => {
      // Create a map of existing notification read statuses
      const existingReadStatuses = new Map<string, boolean>()
      prev.forEach(n => {
        existingReadStatuses.set(n.id, n.read)
      })

      // Remove old deadline notifications
      const nonDeadlineNotifications = prev.filter(n => 
        !n.id.startsWith('due-') && !n.id.startsWith('overdue-')
      )

      // Preserve read status for deadline notifications that already existed
      const preservedDeadlineNotifications = deadlineNotifications.map(notification => ({
        ...notification,
        read: existingReadStatuses.get(notification.id) || false
      }))

      // Add new deadline notifications with preserved read status
      return [...preservedDeadlineNotifications, ...nonDeadlineNotifications]
    })
  }, [tasks])

  // Combine generated deadline notifications with manual local ones
  const notifications = localNotifications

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
    // No-op for now since we're not using API
  }, [])

  return {
    notifications,
    addNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refreshNotifications
  }
}
