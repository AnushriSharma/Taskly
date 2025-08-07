import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowRight, Clock, Target, Edit3, Play, BookOpen, CheckCircle, Circle, Trash2, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor, getPriorityBackgroundColor, cn, getTaskTypeAndColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateWeeklySchedule, TaskScheduleItem } from "@/lib/task-scheduler";
import EditTask from "@/components/modals/edit-task";
import QuickAddTask from "@/components/modals/quick-add-task";
import { getTaskDisplayTitle, hasSubtasks, getParentTaskProgress } from "@/lib/task-utils";

// Helper function to get start of current week (Monday)
const getStartOfWeek = (date: Date): Date => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};

// Helper function to get end of current week (Sunday)
const getEndOfWeek = (date: Date): Date => {
  const startOfWeek = getStartOfWeek(date);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return endOfWeek;
};

// Helper function to format week range
const formatWeekRange = (start: Date, end: Date): string => {
  const startStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${startStr} - ${endStr}`;
};

export default function WeeklyPlanner() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      console.log("Client: Attempting to delete task:", id);
      const response = await apiRequest("DELETE", `/api/tasks/${id}`);
      console.log("Client: Delete response status:", response.status);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({
        title: "Task deleted",
        description: "The task has been removed successfully.",
      });
    },
    onError: (error) => {
      console.error("Failed to delete task:", error);
      toast({
        title: "Error",
        description: "Failed to delete task. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Get current week boundaries
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), [currentWeek]);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), [currentWeek]);

  // Generate smart schedule for all tasks
  const taskSchedule = useMemo(() => {
    if (!allTasks) return {};
    return generateWeeklySchedule(allTasks);
  }, [allTasks]);

  // Group tasks and sessions by day
  const weeklyPlan = useMemo(() => {
    if (!allTasks) return {};

    const plan: { [key: string]: Array<{
      id: string;
      type: 'task' | 'session';
      task?: Task;
      sessionItem?: TaskScheduleItem;
      dueDate: Date;
      priority: string;
      title: string;
      description: string;
      isCompleted: boolean;
      sessionType?: string;
    }> } = {};

    // Initialize all days of the week
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const dayKey = day.toISOString().split('T')[0];
      plan[dayKey] = [];
    }

    // Add all tasks due this week
    allTasks.forEach(task => {
      const taskDate = new Date(task.dueDate);
      if (taskDate >= weekStart && taskDate <= weekEnd) {
        const dayKey = taskDate.toISOString().split('T')[0];
        if (plan[dayKey]) {
          // Check if this is a parent task with subtasks
          let description = `Due: ${formatTime(task.dueDate)} • +${task.xpReward} XP`;

          if (hasSubtasks(task.id, allTasks || [])) {
            const progress = getParentTaskProgress(task.id, allTasks || []);
            description = `Due: ${formatTime(task.dueDate)} • ${progress.completed}/${progress.total} subtasks completed • +${task.xpReward} XP`;
          }

          plan[dayKey].push({
            id: task.id,
            type: 'task',
            task,
            dueDate: taskDate,
            priority: task.priority,
            title: getTaskDisplayTitle(task, allTasks || []),
            description,
            isCompleted: task.status === 'completed'
          });
        }
      }
    });

    // Add scheduled work sessions for the week (excluding tasks already due and parent tasks with subtasks)
    const dueTaskIds = new Set();
    const parentTasksWithSubtasks = new Set();

    // Identify tasks that are due this week
    Object.values(plan).forEach(dayItems => {
      dayItems.forEach(item => {
        if (item.task) dueTaskIds.add(item.task.id);
      });
    });

    // Identify parent tasks that have subtasks
    allTasks.forEach(task => {
      if (task.parentTaskId) {
        parentTasksWithSubtasks.add(task.parentTaskId);
      }
    });

    Object.entries(taskSchedule).forEach(([dateKey, sessionItems]) => {
      const date = new Date(dateKey + 'T00:00:00');
      if (date >= weekStart && date <= weekEnd && plan[dateKey]) {
        sessionItems.forEach((sessionItem, index) => {
          // Only add sessions for tasks that aren't already due this week 
          // AND don't have active subtasks
          if (!dueTaskIds.has(sessionItem.taskId) && !parentTasksWithSubtasks.has(sessionItem.taskId)) {
            plan[dateKey].push({
              id: `${sessionItem.taskId}-${dateKey}-${index}`,
              type: 'session',
              sessionItem,
              dueDate: date,
              priority: sessionItem.originalTask.priority,
              title: sessionItem.description,
              description: `${sessionItem.sessionType.toUpperCase()} session • Due: ${new Date(sessionItem.originalTask.dueDate).toLocaleDateString()}`,
              isCompleted: false,
              sessionType: sessionItem.sessionType
            });
          }
        });
      }
    });

    // Sort items within each day by completion status, then by priority
    Object.keys(plan).forEach(dayKey => {
      plan[dayKey].sort((a, b) => {
        if (a.isCompleted && !b.isCompleted) return 1;
        if (!a.isCompleted && b.isCompleted) return -1;

        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority as keyof typeof priorityOrder] - priorityOrder[b.priority as keyof typeof priorityOrder];
      });
    });

    return plan;
  }, [allTasks, taskSchedule, weekStart, weekEnd]);

  // Track completed work sessions locally
  const [completedSessions, setCompletedSessions] = useState<Set<string>>(new Set());
  // Track started work sessions locally (transitioned from start to work)
  const [startedSessions, setStartedSessions] = useState<Set<string>>(new Set());

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Task> }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleItemComplete = (item: any, completed: boolean) => {
    if (item.type === 'task' && item.task) {
      updateTaskMutation.mutate({
        id: item.task.id,
        updates: { status: completed ? "completed" : "not_started" }
      });
    } else if (item.type === 'session') {
      setCompletedSessions(prev => {
        const newSet = new Set(prev);
        if (completed) {
          newSet.add(item.id);
        } else {
          newSet.delete(item.id);
        }
        return newSet;
      });
    }
  };

  const handleSessionStart = (item: any) => {
    if (item.type === 'session' && item.sessionType === 'start') {
      setStartedSessions(prev => {
        const newSet = new Set(prev);
        newSet.add(item.id);
        return newSet;
      });
      toast({
        title: "Assignment Started",
        description: `Started working on "${item.sessionItem.originalTask.title}"`,
      });
    }
  };

  const getItemIcon = (item: any) => {
    if (item.type === 'task') {
      const taskInfo = getTaskTypeAndColor(item.task.taskType || 'other', item.title);
      return <Target className={`h-3 w-3 ${taskInfo.icon}`} />;
    }

    switch (item.sessionType) {
      case 'start': return <Play className="h-3 w-3 text-green-600" />;
      case 'work': return <BookOpen className="h-3 w-3 text-blue-600" />;
      case 'review': return <CheckCircle className="h-3 w-3 text-yellow-600" />;
      default: return <Circle className="h-3 w-3 text-gray-600" />;
    }
  };

  const getItemBadgeColor = (item: any) => {
    if (item.type === 'task') {
      const taskInfo = getTaskTypeAndColor(item.task.taskType || 'other', item.title);
      return taskInfo.color;
    }

    // For sessions, show assignment type instead of session type
    if (item.type === 'session' && item.sessionItem?.originalTask) {
      const taskInfo = getTaskTypeAndColor(item.sessionItem.originalTask.taskType || 'other', item.sessionItem.originalTask.title);
      return taskInfo.color;
    }

    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getItemBadgeText = (item: any) => {
    if (item.type === 'task') {
      const taskInfo = getTaskTypeAndColor(item.task.taskType || 'other', item.title);
      return taskInfo.type;
    }

    // For sessions, show assignment type instead of session type
    if (item.type === 'session' && item.sessionItem?.originalTask) {
      const taskInfo = getTaskTypeAndColor(item.sessionItem.originalTask.taskType || 'other', item.sessionItem.originalTask.title);
      return taskInfo.type;
    }

    return 'SESSION';
  };

  const isItemCompleted = (item: any) => {
    if (item.type === 'task') {
      return item.isCompleted;
    }
    return completedSessions.has(item.id);
  };

  const isItemStarted = (item: any) => {
    if (item.type === 'session' && item.sessionType === 'start') {
      return startedSessions.has(item.id);
    }
    return false;
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newWeek = new Date(currentWeek);
    newWeek.setDate(currentWeek.getDate() + (direction === 'next' ? 7 : -7));
    setCurrentWeek(newWeek);
  };

  const goToCurrentWeek = () => {
    setCurrentWeek(new Date());
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-32"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Calculate totals across all days
  const allItems = Object.values(weeklyPlan).flat();
  const completedCount = allItems.filter(item => isItemCompleted(item)).length;
  const totalCount = allItems.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">Weekly Task Manager</h3>
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="ghost" size="sm" onClick={() => navigateWeek('prev')}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium text-gray-600 min-w-[140px] text-center">
              {formatWeekRange(weekStart, weekEnd)}
            </span>
            <Button variant="ghost" size="sm" onClick={() => navigateWeek('next')}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={goToCurrentWeek}>
              Today
            </Button>
            <Button onClick={() => setShowQuickAdd(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Task
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between mt-2">
          <span className="text-sm text-gray-500">
            {completedCount}/{totalCount} completed
          </span>
          {totalCount > 0 && (
            <div className="flex-1 mx-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-primary h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${(completedCount / totalCount) * 100}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="max-h-[70vh] overflow-y-auto space-y-4">
        {totalCount === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p className="text-sm">No tasks or work sessions planned for this week</p>
          </div>
        ) : (
          Object.entries(weeklyPlan).map(([dayKey, dayItems]) => {
            const date = new Date(dayKey + 'T00:00:00');
            const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
            const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            const isToday = date.toDateString() === new Date().toDateString();

            if (dayItems.length === 0) return null;

            return (
              <div key={dayKey} className="space-y-3">
                <div className={cn(
                  "flex items-center space-x-2 px-3 py-2 rounded-lg",
                  isToday ? "bg-primary/10" : "bg-gray-50"
                )}>
                  <h4 className={cn(
                    "text-sm font-semibold",
                    isToday ? "text-primary" : "text-gray-700"
                  )}>
                    {dayName} {dayDate}
                  </h4>
                  {isToday && <Badge className="text-xs bg-primary text-white">Today</Badge>}
                  <span className="text-xs text-gray-500 ml-auto">
                    {dayItems.filter(item => isItemCompleted(item)).length}/{dayItems.length} completed
                  </span>
                </div>

                <div className="space-y-2 pl-3">
                  {dayItems.map(item => {
                    const completed = isItemCompleted(item);
                    const started = isItemStarted(item);
                    const isOverdue = item.type === 'task' && item.dueDate < new Date() && !completed;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${
                          completed 
                            ? 'bg-gray-50 border-gray-200' 
                            : started
                            ? 'bg-blue-50 border-blue-200'
                            : isOverdue
                            ? 'bg-red-50 border-red-200'
                            : item.type === 'task' && item.priority
                            ? getPriorityBackgroundColor(item.priority)
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        {item.type === 'session' && item.sessionType === 'start' && !completed && !started ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSessionStart(item)}
                            className="h-6 w-12 text-xs bg-green-100 text-green-700 hover:bg-green-200"
                          >
                            START
                          </Button>
                        ) : (
                          <Checkbox
                            checked={completed}
                            onCheckedChange={(checked) => handleItemComplete(item, !!checked)}
                            disabled={updateTaskMutation.isPending}
                            className="h-4 w-4"
                          />
                        )}

                        <div className="flex items-center space-x-2">
                          {getItemIcon(item)}
                          <Badge className={`text-xs ${getItemBadgeColor(item)}`}>
                            {getItemBadgeText(item)}
                          </Badge>
                          {item.priority && (
                            <Badge className={getPriorityColor(item.priority)}>
                              {item.priority.toUpperCase()}
                            </Badge>
                          )}
                          {isOverdue && (
                            <Badge className="bg-red-600 text-white text-xs">
                              OVERDUE
                            </Badge>
                          )}
                        </div>

                        <div className="flex-1">
                          <h5 className={`font-medium text-sm ${
                            completed 
                              ? "text-gray-500 line-through" 
                              : started 
                              ? "text-blue-700" 
                              : "text-gray-900"
                          }`}>
                            {item.title}
                          </h5>
                          <p className="text-xs text-gray-500 mt-1">
                            {item.description}
                          </p>

                        </div>

                        <div className="flex items-center space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingTask(item.type === 'task' ? item.task! : item.sessionItem!.originalTask)}
                            className="h-6 w-6 p-0"
                          >
                            <Edit3 className="h-3 w-3 text-gray-500" />
                          </Button>
                          {((item.type === 'task' && item.task) || (item.type === 'session' && item.sessionItem?.originalTask)) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const taskToDelete = item.type === 'task' ? item.task : item.sessionItem?.originalTask;
                                if (taskToDelete) deleteTaskMutation.mutate(taskToDelete.id);
                              }}
                              disabled={deleteTaskMutation.isPending}
                              className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </CardContent>

      <EditTask
        task={editingTask}
        open={!!editingTask}
        onOpenChange={(open) => !open && setEditingTask(null)}
      />

      <QuickAddTask
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
      />
    </Card>
  );
}