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
      return "text-red-800 bg-red-100";
    case "medium":
      return "text-yellow-800 bg-yellow-100";
    case "low":
      return "text-green-800 bg-green-100";
    default:
      return "text-gray-800 bg-gray-100";
  }
}

export function getPriorityBackgroundColor(priority: string): string {
  switch (priority) {
    case "high":
      return "bg-red-50 border-red-200";
    case "medium":
      return "bg-yellow-50 border-yellow-200";
    case "low":
      return "bg-green-50 border-green-200";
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

export function getTaskTypeAndColor(taskTitle: string): { type: string; color: string; icon: string } {
  const title = taskTitle.toLowerCase();
  
  // Check for test-related keywords
  if (title.includes('test') || title.includes('exam') || title.includes('quiz') || title.includes('midterm') || title.includes('final')) {
    return {
      type: 'TEST',
      color: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: 'text-blue-600'
    };
  }
  
  // Check for assignment deadline keywords
  if (title.includes('deadline') || title.includes('due') || title.includes('submission')) {
    return {
      type: 'DEADLINE',
      color: 'bg-red-100 text-red-800 border-red-200',
      icon: 'text-red-600'
    };
  }
  
  // Default to assignment (purple)
  return {
    type: 'ASSIGNMENT',
    color: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: 'text-purple-600'
  };
}
