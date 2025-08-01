import type { Task } from "@shared/schema";

/**
 * Get the display title for a task, including parent task prefix if it's a subtask
 */
export function getTaskDisplayTitle(task: Task, allTasks: Task[]): string {
  if (!task.parentTaskId) {
    return task.title;
  }

  const parentTask = allTasks.find(t => t.id === task.parentTaskId);
  if (!parentTask) {
    return task.title;
  }

  return `${parentTask.title}: ${task.title}`;
}

/**
 * Get all subtasks for a given parent task
 */
export function getSubtasks(parentTaskId: string, allTasks: Task[]): Task[] {
  return allTasks.filter(task => task.parentTaskId === parentTaskId);
}

/**
 * Get all parent tasks (tasks without a parent)
 */
export function getParentTasks(allTasks: Task[]): Task[] {
  return allTasks.filter(task => !task.parentTaskId);
}

/**
 * Check if a task is a subtask
 */
export function isSubtask(task: Task): boolean {
  return !!task.parentTaskId;
}

/**
 * Get completion progress for a parent task based on its subtasks
 */
export function getParentTaskProgress(parentTaskId: string, allTasks: Task[]): { completed: number; total: number } {
  const subtasks = getSubtasks(parentTaskId, allTasks);
  const completed = subtasks.filter(task => task.status === 'completed').length;
  return { completed, total: subtasks.length };
}

/**
 * Check if a parent task has any subtasks
 */
export function hasSubtasks(taskId: string, allTasks: Task[]): boolean {
  return allTasks.some(task => task.parentTaskId === taskId);
}