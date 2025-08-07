
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus, Edit3, Trash2, Target, Clock, BookOpen, CheckCircle, Circle, Play } from "lucide-react";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor, getPriorityBackgroundColor, cn, getTaskTypeAndColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateWeeklySchedule, TaskScheduleItem } from "@/lib/task-scheduler";
import EditTask from "@/components/modals/edit-task";
import QuickAddTask from "@/components/modals/quick-add-task";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type ViewMode = 'month' | 'week';

// Helper functions
const getStartOfWeek = (date: Date): Date => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day;
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getEndOfWeek = (date: Date): Date => {
  const startOfWeek = getStartOfWeek(date);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return endOfWeek;
};

const formatWeekRange = (start: Date, end: Date): string => {
  const startStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${startStr} - ${endStr}`;
};

export default function UnifiedCalendar() {
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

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

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/tasks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      toast({
        title: "Task deleted",
        description: "The task has been removed successfully.",
      });
    },
    onError: (error: any) => {
      console.error("Delete task error:", error);
      const errorMessage = error?.message || "Failed to delete task. Please try again.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  // Generate smart schedule for all tasks
  const taskSchedule = useMemo(() => {
    if (!allTasks) return {};
    return generateWeeklySchedule(allTasks);
  }, [allTasks]);

  // Track completed work sessions locally
  const [completedSessions, setCompletedSessions] = useState<Set<string>>(new Set());
  const [startedSessions, setStartedSessions] = useState<Set<string>>(new Set());
  // Track expanded days for "show more" functionality
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  // Get calendar data for current month
  const calendarData = useMemo(() => {
    if (viewMode !== 'month') return { weeks: [], month: 0, year: 0 };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    const endDate = new Date(lastDay);
    endDate.setDate(endDate.getDate() + (6 - endDate.getDay()));

    const weeks = [];
    let currentWeekStart = new Date(startDate);

    while (currentWeekStart <= endDate) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date(currentWeekStart);
        date.setDate(date.getDate() + i);
        week.push(date);
      }
      weeks.push(week);
      currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }

    return { weeks, month, year };
  }, [currentDate, viewMode]);

  // Get week data for week view
  const weekData = useMemo(() => {
    if (viewMode !== 'week') return {};

    const weekStart = getStartOfWeek(currentDate);
    const weekEnd = getEndOfWeek(currentDate);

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
          plan[dayKey].push({
            id: task.id,
            type: 'task',
            task,
            dueDate: taskDate,
            priority: task.priority,
            title: task.title,
            description: `Due: ${formatTime(task.dueDate)} • +${task.xpReward} XP`,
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
  }, [currentDate, viewMode, allTasks, taskSchedule]);

  // Group tasks by date for month view
  const tasksByDate = useMemo(() => {
    if (!allTasks || viewMode !== 'month') return {};

    return allTasks.reduce((groups: Record<string, Task[]>, task) => {
      const taskDate = new Date(task.dueDate);
      const dateKey = `${taskDate.getFullYear()}-${taskDate.getMonth()}-${taskDate.getDate()}`;

      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(task);
      return groups;
    }, {});
  }, [allTasks, viewMode]);

  const navigate = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (viewMode === 'month') {
        newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
      } else {
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
      }
      return newDate;
    });
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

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

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isCurrentMonth = (date: Date) => {
    return date.getMonth() === calendarData.month;
  };

  const getTasksForDate = (date: Date) => {
    const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return tasksByDate[dateKey] || [];
  };

  const getDayKey = (date: Date) => {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  };

  const toggleDayExpansion = (date: Date) => {
    const dayKey = getDayKey(date);
    setExpandedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(dayKey)) {
        newSet.delete(dayKey);
      } else {
        newSet.add(dayKey);
      }
      return newSet;
    });
  };

  const getItemIcon = (item: any) => {
    if (item.type === 'task') {
      const taskInfo = getTaskTypeAndColor(item.title);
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
      const taskInfo = getTaskTypeAndColor(item.title);
      return taskInfo.color;
    }

    if (item.sessionType === 'start' && startedSessions.has(item.id)) {
      return 'bg-blue-100 text-blue-800 border-blue-200';
    }

    switch (item.sessionType) {
      case 'start': return 'bg-green-100 text-green-800 border-green-200';
      case 'work': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'review': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getItemBadgeText = (item: any) => {
    if (item.type === 'task') {
      const taskInfo = getTaskTypeAndColor(item.title);
      return taskInfo.type;
    }

    if (item.sessionType === 'start' && startedSessions.has(item.id)) {
      return 'WORKING';
    }

    if (item.sessionType === 'work') {
      return 'WORKING';
    }

    return item.sessionType?.toUpperCase() || 'SESSION';
  };

  const isItemCompleted = (item: any) => {
    if (item.type === 'task') {
      return item.isCompleted;
    }
    return completedSessions.has(item.id);
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
          <div className="h-96 bg-gray-100 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Calendar & Planner</h2>
          <p className="text-gray-600 mt-1">Manage your tasks and view your schedule</p>
        </div>

        <div className="flex items-center space-x-4">
          {/* View Mode Toggle */}
          <div className="flex bg-gray-100 rounded-lg p-1">
            <Button
              variant={viewMode === 'month' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('month')}
              className={viewMode === 'month' ? 'bg-white shadow-sm' : ''}
            >
              Month
            </Button>
            <Button
              variant={viewMode === 'week' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('week')}
              className={viewMode === 'week' ? 'bg-white shadow-sm' : ''}
            >
              Week
            </Button>
          </div>

          {/* Navigation */}
          <Button variant="outline" size="sm" onClick={() => navigate('prev')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center space-x-2 min-w-[200px] justify-center">
            <CalendarIcon className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">
              {viewMode === 'month' 
                ? `${MONTHS[calendarData.month]} ${calendarData.year}`
                : formatWeekRange(getStartOfWeek(currentDate), getEndOfWeek(currentDate))
              }
            </h3>
          </div>

          <Button variant="outline" size="sm" onClick={() => navigate('next')}>
            <ChevronRight className="h-4 w-4" />
          </Button>

          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>

          <Button onClick={() => setShowQuickAdd(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Calendar Content */}
      <Card>
        <CardContent className="p-0">
          {viewMode === 'month' ? (
            <>
              {/* Days of Week Header */}
              <div className="grid grid-cols-7 border-b">
                {DAYS.map(day => (
                  <div key={day} className="p-4 text-center font-medium text-gray-700 bg-gray-50">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Weeks */}
              {calendarData.weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="grid grid-cols-7 border-b last:border-b-0">
                  {week.map((date, dayIndex) => {
                    const dayTasks = getTasksForDate(date);
                    const incompleteTasks = dayTasks.filter(t => t.status !== "completed");
                    const completedTasks = dayTasks.filter(t => t.status === "completed");

                    return (
                      <div
                        key={dayIndex}
                        className={`min-h-[120px] p-2 border-r last:border-r-0 ${
                          !isCurrentMonth(date) 
                            ? 'bg-gray-50 text-gray-400' 
                            : isToday(date) 
                              ? 'bg-primary/5 border-primary border-2' 
                              : 'bg-white'
                        }`}
                      >
                        {/* Date Number */}
                        <div className={`text-sm mb-2 ${
                          isToday(date) 
                            ? 'font-bold text-primary' 
                            : isCurrentMonth(date) 
                              ? 'font-medium text-gray-900' 
                              : 'text-gray-400'
                        }`}>
                          {date.getDate()}
                        </div>

                        {/* Tasks */}
                        <div className="space-y-1">
                          {(() => {
                            const dayKey = getDayKey(date);
                            const isExpanded = expandedDays.has(dayKey);
                            const visibleIncomplete = isExpanded ? incompleteTasks : incompleteTasks.slice(0, 2);
                            const visibleCompleted = isExpanded ? completedTasks : completedTasks.slice(0, 1);
                            const maxVisibleInCollapsed = 3;

                            return (
                              <>
                                {visibleIncomplete.map(task => (
                                  <div
                                    key={task.id}
                                    className={`text-xs p-1.5 rounded ${getPriorityColor(task.priority)} cursor-pointer hover:opacity-80 leading-tight`}
                                    title={`${task.title} - Due: ${formatTime(task.dueDate)}`}
                                  >
                                    <div className="break-words font-medium">
                                      {task.title}
                                    </div>
                                  </div>
                                ))}

                                {visibleCompleted.map(task => (
                                  <div
                                    key={task.id}
                                    className="text-xs p-1.5 rounded bg-green-100 text-green-800 opacity-75 cursor-pointer leading-tight"
                                    title={`${task.title} - Completed`}
                                  >
                                    <div className="break-words font-medium">
                                      ✓ {task.title}
                                    </div>
                                  </div>
                                ))}

                                {dayTasks.length > maxVisibleInCollapsed && !isExpanded && (
                                  <button
                                    onClick={() => toggleDayExpansion(date)}
                                    className="text-xs text-blue-500 hover:text-blue-700 p-1 font-medium cursor-pointer hover:bg-blue-50 rounded transition-colors w-full text-left"
                                  >
                                    +{dayTasks.length - maxVisibleInCollapsed} more
                                  </button>
                                )}

                                {isExpanded && dayTasks.length > maxVisibleInCollapsed && (
                                  <button
                                    onClick={() => toggleDayExpansion(date)}
                                    className="text-xs text-blue-500 hover:text-blue-700 p-1 font-medium cursor-pointer hover:bg-blue-50 rounded transition-colors w-full text-left"
                                  >
                                    Show less
                                  </button>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </>
          ) : (
            /* Week View */
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {Object.keys(weekData).length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-sm">No tasks or work sessions planned for this week</p>
                </div>
              ) : (
                Object.entries(weekData).map(([dayKey, dayItems]) => {
                  const date = new Date(dayKey + 'T00:00:00');
                  const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
                  const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                  const todayCheck = isToday(date);

                  if (dayItems.length === 0) return null;

                  return (
                    <div key={dayKey} className="space-y-3">
                      <div className={cn(
                        "flex items-center space-x-2 px-2 py-1 rounded",
                        todayCheck ? "bg-primary/10" : "bg-gray-50"
                      )}>
                        <h4 className={cn(
                          "text-sm font-semibold",
                          todayCheck ? "text-primary" : "text-gray-700"
                        )}>
                          {dayName.slice(0, 3)} {dayDate}
                        </h4>
                        {todayCheck && <Badge className="text-xs bg-primary text-white">Today</Badge>}
                      </div>

                      <div className="space-y-2 pl-2">
                        {dayItems.map(item => {
                          const completed = isItemCompleted(item);
                          const started = startedSessions.has(item.id);
                          const isOverdue = item.type === 'task' && item.dueDate < new Date() && !completed;

                          return (
                            <div
                              key={item.id}
                              className={`flex items-center space-x-3 p-2 rounded-lg border transition-all ${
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
                                {item.type === 'task' && item.task && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteTaskMutation.mutate(item.task!.id)}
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
            </div>
          )}
        </CardContent>
      </Card>

      <EditTask
        task={editingTask}
        open={!!editingTask}
        onOpenChange={(open) => !open && setEditingTask(null)}
      />

      <QuickAddTask
        open={showQuickAdd}
        onOpenChange={setShowQuickAdd}
      />
    </div>
  );
}
