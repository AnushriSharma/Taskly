
export interface TaskScheduleItem {
  taskId: string;
  taskTitle: string;
  originalTask: any;
  suggestedDate: Date;
  sessionType: 'start' | 'work' | 'review' | 'due';
  description: string;
}

export function calculateTaskSchedule(task: any): TaskScheduleItem[] {
  const dueDate = new Date(task.dueDate);
  const schedule: TaskScheduleItem[] = [];
  
  // Calculate days in advance based on difficulty/priority
  let daysInAdvance = 1;
  let workSessions = 1;
  
  switch (task.priority) {
    case 'high':
      daysInAdvance = 5;
      workSessions = 3;
      break;
    case 'medium':
      daysInAdvance = 3;
      workSessions = 2;
      break;
    case 'low':
      daysInAdvance = 1;
      workSessions = 1;
      break;
  }

  // Create schedule items
  for (let i = 0; i < workSessions; i++) {
    const sessionDate = new Date(dueDate);
    const dayOffset = daysInAdvance - Math.floor(i * (daysInAdvance / workSessions));
    sessionDate.setDate(dueDate.getDate() - dayOffset);
    
    let sessionType: 'start' | 'work' | 'review' | 'due' = 'work';
    let description = '';
    
    if (i === 0) {
      sessionType = 'start';
      description = `Start working on ${task.title}`;
    } else if (i === workSessions - 1) {
      sessionType = 'review';
      description = `Final review for ${task.title}`;
    } else {
      description = `Continue work on ${task.title}`;
    }
    
    schedule.push({
      taskId: task.id,
      taskTitle: task.title,
      originalTask: task,
      suggestedDate: sessionDate,
      sessionType,
      description
    });
  }
  
  // Add the due date item
  schedule.push({
    taskId: task.id,
    taskTitle: task.title,
    originalTask: task,
    suggestedDate: dueDate,
    sessionType: 'due',
    description: `${task.title} is due`
  });
  
  return schedule;
}

export function generateWeeklySchedule(tasks: any[]): { [key: string]: TaskScheduleItem[] } {
  const schedule: { [key: string]: TaskScheduleItem[] } = {};
  
  tasks.forEach(task => {
    if (task.status !== 'completed') {
      const taskSchedule = calculateTaskSchedule(task);
      
      taskSchedule.forEach(item => {
        const dateKey = item.suggestedDate.toISOString().split('T')[0];
        if (!schedule[dateKey]) {
          schedule[dateKey] = [];
        }
        schedule[dateKey].push(item);
      });
    }
  });
  
  // Sort items within each day
  Object.keys(schedule).forEach(dateKey => {
    schedule[dateKey].sort((a, b) => {
      // Sort by session type priority: start, work, review, due
      const typeOrder = { start: 0, work: 1, review: 2, due: 3 };
      return typeOrder[a.sessionType] - typeOrder[b.sessionType];
    });
  });
  
  return schedule;
}
