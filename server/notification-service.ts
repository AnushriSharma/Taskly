import { Task, InsertNotification, Notification } from "@shared/schema";
import { storage } from "./storage";

export interface NotificationRule {
  priority: 'low' | 'medium' | 'high';
  reminderDays: number[]; // Days before due date to send reminders
  reminderTimes: string[]; // Times of day to send reminders (HH:MM format)
}

// Smart notification rules based on task priority
export const notificationRules: NotificationRule[] = [
  {
    priority: 'low',
    reminderDays: [3, 1], // 3 days before, 1 day before
    reminderTimes: ['09:00', '18:00'] // 9 AM and 6 PM
  },
  {
    priority: 'medium',
    reminderDays: [7, 3, 1], // 7 days, 3 days, 1 day before
    reminderTimes: ['09:00', '14:00', '18:00'] // 9 AM, 2 PM, 6 PM
  },
  {
    priority: 'high',
    reminderDays: [14, 7, 3, 1], // 2 weeks, 1 week, 3 days, 1 day before
    reminderTimes: ['09:00', '12:00', '15:00', '18:00'] // 9 AM, 12 PM, 3 PM, 6 PM
  }
];

export class NotificationService {
  
  /**
   * Schedule notifications for a task based on its priority
   */
  async scheduleNotificationsForTask(task: Task): Promise<void> {
    const rule = notificationRules.find(r => r.priority === task.priority);
    if (!rule) return;

    const dueDate = new Date(task.dueDate);
    const notifications: InsertNotification[] = [];

    // Create notifications for each reminder day and time
    for (const daysBefore of rule.reminderDays) {
      for (const time of rule.reminderTimes) {
        const scheduledDate = new Date(dueDate);
        scheduledDate.setDate(scheduledDate.getDate() - daysBefore);
        
        const [hours, minutes] = time.split(':').map(Number);
        scheduledDate.setHours(hours, minutes, 0, 0);

        // Only schedule if the notification time is in the future
        if (scheduledDate > new Date()) {
          const notification: InsertNotification = {
            userId: task.userId,
            taskId: task.id,
            type: this.getNotificationType(daysBefore),
            title: this.getNotificationTitle(task, daysBefore),
            message: this.getNotificationMessage(task, daysBefore),
            scheduledFor: scheduledDate,
            isRead: false
          };

          notifications.push(notification);
        }
      }
    }

    // Save all notifications
    for (const notification of notifications) {
      await storage.createNotification(notification);
    }
  }

  /**
   * Update notifications when a task is modified
   */
  async updateNotificationsForTask(task: Task): Promise<void> {
    // Delete existing notifications for this task first
    await storage.deleteNotificationsByTaskId(task.id);
    // Then create new ones
    await this.scheduleNotificationsForTask(task);
  }

  /**
   * Delete all notifications for a task (when task is deleted)
   */
  async deleteNotificationsForTask(taskId: string): Promise<void> {
    await storage.deleteNotificationsByTaskId(taskId);
  }

  /**
   * Clean up notifications for tasks that no longer exist
   */
  async cleanupOrphanedNotifications(): Promise<void> {
    // Get all tasks
    const allTasks = await storage.getAllTasks();
    const taskIds = new Set(allTasks.map(task => task.id));
    
    // Get all notifications
    const allNotifications = await storage.getAllNotifications();
    
    // Delete notifications for tasks that no longer exist
    for (const notification of allNotifications) {
      if (notification.taskId && !taskIds.has(notification.taskId)) {
        await storage.deleteNotification(notification.id);
      }
    }
  }

  /**
   * Generate notifications for all existing tasks for a user
   */
  async generateNotificationsForAllTasks(userId: string): Promise<void> {
    const tasks = await storage.getTasksByUserId(userId);
    
    // Only generate notifications for incomplete tasks
    const incompleteTasks = tasks.filter(task => 
      task.status !== 'completed' && task.status !== 'submitted'
    );
    
    for (const task of incompleteTasks) {
      // Delete existing notifications for this task first to avoid duplicates
      await storage.deleteNotificationsByTaskId(task.id);
      
      // Then create new notifications
      await this.scheduleNotificationsForTask(task);
    }
    
    console.log(`Generated notifications for ${incompleteTasks.length} tasks for user ${userId}`);
  }

  /**
   * Process pending notifications (to be called periodically)
   */
  async processPendingNotifications(): Promise<void> {
    const pendingNotifications = await storage.getPendingNotifications();
    
    for (const notification of pendingNotifications) {
      try {
        // In a real system, you'd send actual notifications here
        // For now, we'll just mark them as sent
        await storage.markNotificationAsSent(notification.id);
        
        console.log(`📧 Notification sent: ${notification.title} - ${notification.message}`);
      } catch (error) {
        console.error('Failed to send notification:', error);
      }
    }
  }

  /**
   * Get notification type based on days before due date
   */
  private getNotificationType(daysBefore: number): string {
    if (daysBefore >= 7) return 'early_reminder';
    if (daysBefore >= 3) return 'reminder';
    if (daysBefore >= 1) return 'deadline_approaching';
    return 'urgent_reminder';
  }

  /**
   * Generate notification title
   */
  private getNotificationTitle(task: Task, daysBefore: number): string {
    const urgencyMap = {
      14: '2 weeks',
      7: '1 week',
      3: '3 days',
      1: '1 day'
    };

    const timeLeft = urgencyMap[daysBefore as keyof typeof urgencyMap] || `${daysBefore} days`;
    
    if (daysBefore >= 7) {
      return `📚 Upcoming Task: ${task.title}`;
    } else if (daysBefore >= 3) {
      return `⏰ Task Reminder: ${task.title}`;
    } else {
      return `🚨 Deadline Alert: ${task.title}`;
    }
  }

  /**
   * Generate notification message
   */
  private getNotificationMessage(task: Task, daysBefore: number): string {
    const urgencyMap = {
      14: '2 weeks',
      7: '1 week',
      3: '3 days',
      1: '1 day'
    };

    const timeLeft = urgencyMap[daysBefore as keyof typeof urgencyMap] || `${daysBefore} days`;
    const dueDate = new Date(task.dueDate).toLocaleDateString();
    const dueTime = new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (daysBefore >= 7) {
      return `Your task "${task.title}" is due in ${timeLeft} (${dueDate} at ${dueTime}). Start planning your approach!`;
    } else if (daysBefore >= 3) {
      return `Don't forget: "${task.title}" is due in ${timeLeft} (${dueDate} at ${dueTime}). Time to get started!`;
    } else if (daysBefore === 1) {
      return `⚠️ Last chance! "${task.title}" is due tomorrow (${dueDate} at ${dueTime}). Complete it today!`;
    } else {
      return `🔥 Urgent: "${task.title}" is due in ${timeLeft}! Complete it now!`;
    }
  }

  /**
   * Get smart notification summary for dashboard
   */
  async getNotificationSummary(userId: string): Promise<{
    total: number;
    unread: number;
    urgent: number;
    upcoming: Notification[];
  }> {
    const notifications = await storage.getNotificationsByUserId(userId);
    const now = new Date();
    const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const unread = notifications.filter(n => !n.isRead).length;
    const urgent = notifications.filter(n => 
      !n.sentAt && 
      n.scheduledFor <= next24Hours && 
      (n.type === 'deadline_approaching' || n.type === 'urgent_reminder')
    ).length;
    
    const upcoming = notifications
      .filter(n => !n.sentAt && n.scheduledFor <= next24Hours)
      .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
      .slice(0, 5);

    return {
      total: notifications.length,
      unread,
      urgent,
      upcoming
    };
  }
}

export const notificationService = new NotificationService();