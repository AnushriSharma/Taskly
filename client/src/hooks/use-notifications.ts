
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
  const [localNotifications, setLocalNotifications] = useState<Notification[]>(() => {
    try {
      const saved = localStorage.getItem('taskly-notifications')
      if (saved) {
        const parsed = JSON.parse(saved)
        // Convert timestamp strings back to Date objects
        return parsed.map((notification: any) => ({
          ...notification,
          timestamp: new Date(notification.timestamp)
        }))
      }
      return []
    } catch {
      return []
    }
  })

  // Fetch tasks to generate deadline notifications
  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ['/api/tasks'],
  })

  // Persist notifications to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('taskly-notifications', JSON.stringify(localNotifications))
    } catch {
      // Handle localStorage errors silently
    }
  }, [localNotifications])

  // Generate smart deadline notifications from tasks
  useEffect(() => {
    if (!tasks.length) return

    const now = new Date()
    
    setLocalNotifications(prev => {
      // Create a map of existing notifications by ID
      const existingNotifications = new Map<string, Notification>()
      prev.forEach(n => {
        existingNotifications.set(n.id, n)
      })

      // Keep track of dismissed notification IDs
      const dismissedNotificationIds = new Set<string>()
      
      // Generate notifications only for tasks that don't already have them or haven't been dismissed
      const newDeadlineNotifications: Notification[] = []
      
      tasks.forEach(task => {
        if (task.status === 'completed' || task.status === 'submitted') return

        const dueDate = new Date(task.dueDate)
        const timeDiff = dueDate.getTime() - now.getTime()
        const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24))

        let notificationId: string
        let notification: Notification | null = null

        if (daysDiff === 0) {
          notificationId = `due-today-${task.id}`
          notification = {
            id: notificationId,
            title: 'Assignment Due Today!',
            message: `"${task.title}" is due today at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            type: 'error',
            timestamp: now,
            read: false
          }
        } else if (daysDiff === 1) {
          notificationId = `due-tomorrow-${task.id}`
          notification = {
            id: notificationId,
            title: 'Assignment Due Tomorrow',
            message: `"${task.title}" is due tomorrow at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            type: 'warning',
            timestamp: now,
            read: false
          }
        } else if (daysDiff > 0 && daysDiff <= 3) {
          notificationId = `due-soon-${task.id}`
          notification = {
            id: notificationId,
            title: `Assignment Due in ${daysDiff} days`,
            message: `"${task.title}" is due on ${dueDate.toLocaleDateString()} at ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            type: 'info',
            timestamp: now,
            read: false
          }
        } else if (daysDiff < 0) {
          notificationId = `overdue-${task.id}`
          notification = {
            id: notificationId,
            title: `Assignment Overdue!`,
            message: `"${task.title}" was due ${Math.abs(daysDiff)} day${Math.abs(daysDiff) > 1 ? 's' : ''} ago`,
            type: 'error',
            timestamp: now,
            read: false
          }
        }

        if (notification) {
          // If this notification already exists, preserve its read status and timestamp
          const existingNotification = existingNotifications.get(notification.id)
          if (existingNotification) {
            notification.read = existingNotification.read
            notification.timestamp = existingNotification.timestamp
            newDeadlineNotifications.push(notification)
          } else {
            // Only add new notifications if they haven't been dismissed before
            const dismissedKey = `dismissed-${notification.id}`
            const wasDismissed = localStorage.getItem(dismissedKey)
            if (!wasDismissed) {
              newDeadlineNotifications.push(notification)
            }
          }
        }
      })

      // Keep non-deadline notifications and replace deadline notifications
      const nonDeadlineNotifications = prev.filter(n => 
        !n.id.startsWith('due-') && !n.id.startsWith('overdue-')
      )

      return [...newDeadlineNotifications, ...nonDeadlineNotifications]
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
    // Mark as dismissed in localStorage to prevent regeneration
    try {
      localStorage.setItem(`dismissed-${id}`, 'true')
    } catch {
      // Handle localStorage errors silently
    }
    
    setLocalNotifications(prev => 
      prev.filter(n => n.id !== id)
    )
  }, [])

  const markAllAsRead = useCallback(() => {
    // Mark all current notifications as dismissed
    localNotifications.forEach(notification => {
      try {
        localStorage.setItem(`dismissed-${notification.id}`, 'true')
      } catch {
        // Handle localStorage errors silently
      }
    })
    
    setLocalNotifications([])
  }, [localNotifications])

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
