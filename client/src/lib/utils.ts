import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  const d = new Date(date);
  const now = new Date();
  const diffInHours = (d.getTime() - now.getTime()) / (1000 * 60 * 60);

  if (diffInHours < 24 && diffInHours > 0) {
    return "Tomorrow";
  } else if (diffInHours < 0 && diffInHours > -24) {
    return "Yesterday";
  } else if (diffInHours < 168 && diffInHours > 0) { // Within a week
    return d.toLocaleDateString("en-US", { weekday: "long" });
  }

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== now.getFullYear() && { year: "numeric" })
  });
}

export function formatTime(date: string | Date): string {
  return new Date(date).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

export function formatDateTime(date: string | Date): string {
  return `${formatDate(date)} at ${formatTime(date)}`;
}

export function getPriorityColor(priority: string): string {
  switch (priority) {
    case "high":
      return "bg-red-50 text-red-700 border-red-100";
    case "medium":
      return "bg-yellow-50 text-yellow-700 border-yellow-100";
    case "low":
      return "bg-green-50 text-green-700 border-green-100";
    default:
      return "bg-gray-50 text-gray-700 border-gray-100";
  }
}

export function getPriorityBackgroundColor(priority: string): string {
  switch (priority) {
    case "high":
      return "bg-red-100 border-red-300";
    case "medium":
      return "bg-yellow-100 border-yellow-300";
    case "low":
      return "bg-green-100 border-green-300";
    default:
      return "bg-gray-50 border-gray-200";
  }
}

export function getTaskStatusColor(status: string): string {
  switch (status) {
    case "completed":
      return "text-green-800 bg-green-100";
    case "in_progress":
      return "text-blue-800 bg-blue-100";
    case "submitted":
      return "text-purple-800 bg-purple-100";
    default:
      return "text-gray-800 bg-gray-100";
  }
}

export function calculateXpToNextLevel(currentXp: number): { current: number; next: number; progress: number } {
  const current = Math.floor(currentXp / 1000) * 1000;
  const next = current + 1000;
  const progress = ((currentXp - current) / 1000) * 100;

  return { current, next, progress };
}

export function getTaskTypeAndColor(taskType: string, taskTitle?: string): { type: string; color: string; icon: string } {
  // If we have a specific task type, use it
  if (taskType && taskType !== 'other') {
    switch (taskType) {
      case 'test':
      case 'exam':
      case 'quiz':
        return {
          type: 'TEST',
          color: 'bg-blue-50 text-blue-700 border-blue-100',
          icon: 'text-blue-600'
        };
      case 'project':
        return {
          type: 'PROJECT',
          color: 'bg-green-50 text-green-700 border-green-100',
          icon: 'text-green-600'
        };
      case 'homework':
        return {
          type: 'HOMEWORK',
          color: 'bg-orange-50 text-orange-700 border-orange-100',
          icon: 'text-orange-600'
        };
      case 'assignment':
      default:
        return {
          type: 'ASSIGNMENT',
          color: 'bg-purple-50 text-purple-700 border-purple-100',
          icon: 'text-purple-600'
        };
    }
  }

  // Fallback to title-based detection for backward compatibility
  const title = (taskTitle || '').toLowerCase();

  if (title.includes('test') || title.includes('exam') || title.includes('quiz') || title.includes('midterm') || title.includes('final')) {
    return {
      type: 'TEST',
      color: 'bg-blue-50 text-blue-700 border-blue-100',
      icon: 'text-blue-600'
    };
  }

  if (title.includes('project')) {
    return {
      type: 'PROJECT',
      color: 'bg-green-50 text-green-700 border-green-100',
      icon: 'text-green-600'
    };
  }

  if (title.includes('homework') || title.includes('hw')) {
    return {
      type: 'HOMEWORK',
      color: 'bg-orange-50 text-orange-700 border-orange-100',
      icon: 'text-orange-600'
    };
  }

  return {
    type: 'ASSIGNMENT',
    color: 'bg-purple-50 text-purple-700 border-purple-100',
    icon: 'text-purple-600'
  };
}