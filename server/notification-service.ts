
import { storage } from "./storage";
import type { Task } from "@shared/schema";

export interface NotificationData {
  userId: string;
  taskId: string;
  title: string;
  message: string;
  type: 'warning' | 'info' | 'error' | 'success';
  priority: 'low' | 'medium' | 'high';
  dueDate: Date;
}

export class NotificationService {
  // Get days in advance based on priority
  private getDaysInAdvance(priority: string): number {
    switch (priority) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 2;
    }
  }

  // Check if a notification should be sent for a task
  private shouldNotify(task: Task): boolean {
    if (task.status === 'completed') return false;
    
    const now = new Date();
    const dueDate = new Date(task.dueDate);
    const daysInAdvance = this.getDaysInAdvance(task.priority);
    
    // Calculate notification date
    const notificationDate = new Date(dueDate);
    notificationDate.setDate(dueDate.getDate() - daysInAdvance);
    notificationDate.setHours(0, 0, 0, 0);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Should notify if today is the notification date or later (but task isn't overdue)
    return today >= notificationDate && today <= dueDate;
  }

  // Generate notification data for a task
  private createNotificationData(task: Task): NotificationData {
    const now = new Date();
    const dueDate = new Date(task.dueDate);
    const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    let message: string;
    let type: 'warning' | 'info' | 'error' | 'success' = 'info';
    
    if (daysUntilDue < 0) {
      message = `Task is overdue by ${Math.abs(daysUntilDue)} day(s)`;
      type = 'error';
    } else if (daysUntilDue === 0) {
      message = 'Task is due today';
      type = 'warning';
    } else if (daysUntilDue === 1) {
      message = 'Task is due tomorrow';
      type = 'warning';
    } else {
      message = `Task is due in ${daysUntilDue} day(s)`;
      type = 'info';
    }

    return {
      userId: task.userId,
      taskId: task.id,
      title: `${task.priority.toUpperCase()} Priority: ${task.title}`,
      message,
      type,
      priority: task.priority as 'low' | 'medium' | 'high',
      dueDate
    };
  }

  // Get all notifications for a user
  async getNotificationsForUser(userId: string): Promise<NotificationData[]> {
    try {
      const tasks = await storage.getTasksByUserId(userId);
      const notifications: NotificationData[] = [];

      for (const task of tasks) {
        if (this.shouldNotify(task)) {
          notifications.push(this.createNotificationData(task));
        }
      }

      // Sort by priority (high first) and then by due date
      return notifications.sort((a, b) => {
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
        
        if (priorityDiff !== 0) return priorityDiff;
        
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
    } catch (error) {
      console.error('Error generating notifications:', error);
      return [];
    }
  }

  // Get all notifications for all users (for system-wide notifications)
  async getAllNotifications(): Promise<NotificationData[]> {
    try {
      const users = await storage.getAllUsers(); // We'll need to implement this
      const allNotifications: NotificationData[] = [];

      for (const user of users) {
        const userNotifications = await this.getNotificationsForUser(user.id);
        allNotifications.push(...userNotifications);
      }

      return allNotifications;
    } catch (error) {
      console.error('Error generating all notifications:', error);
      return [];
    }
  }
}

export const notificationService = new NotificationService();
