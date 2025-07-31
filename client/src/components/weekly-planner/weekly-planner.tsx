
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Calendar, ChevronLeft, ChevronRight, Clock, Target, CalendarDays } from "lucide-react";
import { Task } from "@shared/schema";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateWeeklySchedule, TaskScheduleItem } from "@/lib/task-scheduler";
import QuickAddTask from "@/components/modals/quick-add-task";
import EditTask from "@/components/modals/edit-task";

// Helper functions for week calculations
const getStartOfWeek = (date: Date): Date => {
  const startOfWeek = new Date(date);
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day;
  startOfWeek.setDate(diff);
  startOfWeek.setHours(0, 0, 0, 0);
  return startOfWeek;
};

const getEndOfWeek = (date: Date): Date => {
  const startOfWeek = getStartOfWeek(date);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return endOfWeek;
};

export default function WeeklyPlanner() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tasks, isLoading } = useQuery<Task[]>({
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
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const response = await apiRequest("DELETE", `/api/tasks/${taskId}`);
      if (!response.ok) {
        throw new Error("Failed to delete task");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Task deleted",
        description: "The task has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete task. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Calculate week boundaries
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), [currentWeek]);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), [currentWeek]);

  // Generate smart schedule for all tasks
  const taskSchedule = useMemo(() => {
    if (!tasks) return {};
    return generateWeeklySchedule(tasks);
  }, [tasks]);

  // Group tasks and scheduled items by day
  const weeklyPlan = useMemo(() => {
    const plan: { [key: string]: { dueTasks: Task[], scheduledItems: TaskScheduleItem[] } } = {};

    // Initialize all days of the week
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const dayKey = day.toISOString().split('T')[0];
      plan[dayKey] = { dueTasks: [], scheduledItems: [] };
    }

    // Add due tasks
    if (tasks) {
      tasks.forEach(task => {
        const taskDate = new Date(task.dueDate);
        if (taskDate >= weekStart && taskDate <= weekEnd) {
          const dayKey = taskDate.toISOString().split('T')[0];
          if (plan[dayKey]) {
            plan[dayKey].dueTasks.push(task);
          }
        }
      });
    }

    // Add scheduled items
    Object.entries(taskSchedule).forEach(([dateKey, items]) => {
      const date = new Date(dateKey + 'T00:00:00');
      if (date >= weekStart && date <= weekEnd && plan[dateKey]) {
        plan[dateKey].scheduledItems = items;
      }
    });

    return plan;
  }, [tasks, taskSchedule, weekStart, weekEnd]);

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newWeek = new Date(currentWeek);
    newWeek.setDate(currentWeek.getDate() + (direction === 'next' ? 7 : -7));
    setCurrentWeek(newWeek);
  };

  const goToCurrentWeek = () => {
    setCurrentWeek(new Date());
  };

  const isCurrentWeek = () => {
    const now = new Date();
    const currentWeekStart = getStartOfWeek(now);
    return weekStart.getTime() === currentWeekStart.getTime();
  };

  const formatWeekRange = (start: Date, end: Date) => {
    const startStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const endStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return `${startStr} - ${endStr}`;
  };

  const getSessionIcon = (sessionType: string) => {
    switch (sessionType) {
      case 'start': return <Target className="h-3 w-3" />;
      case 'work': return <Clock className="h-3 w-3" />;
      case 'review': return <Target className="h-3 w-3" />;
      case 'due': return <CalendarDays className="h-3 w-3" />;
      default: return <Clock className="h-3 w-3" />;
    }
  };

  const getSessionColor = (sessionType: string, originalTask: Task, currentDate: Date) => {
    const dueDate = new Date(originalTask.dueDate);
    const isDueDate = currentDate.toDateString() === dueDate.toDateString();
    
    if (isDueDate) {
      // On due date, use specific colors
      switch (sessionType) {
        case 'start': return 'bg-green-100 text-green-800 border-green-200';
        case 'work': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
        case 'review': return 'bg-red-100 text-red-800 border-red-200';
        case 'due': return 'bg-red-100 text-red-800 border-red-200';
        default: return 'bg-gray-100 text-gray-800 border-gray-200';
      }
    } else {
      // Leading up to due date, keep start assignments green and work activities yellow
      switch (sessionType) {
        case 'start': return 'bg-green-100 text-green-800 border-green-200';
        case 'work': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
        case 'review': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
        case 'due': return 'bg-red-100 text-red-800 border-red-200';
        default: return 'bg-gray-100 text-gray-800 border-gray-200';
      }
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-48"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse h-16 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Calculate week statistics
  const allWeekTasks = tasks?.filter(task => {
    const taskDate = new Date(task.dueDate);
    return taskDate >= weekStart && taskDate <= weekEnd;
  }) || [];

  const completedTasks = allWeekTasks.filter(t => t.status === "completed").length;
  const totalScheduledItems = Object.values(weeklyPlan).reduce((sum, day) => sum + day.scheduledItems.length, 0);
  const weekProgress = allWeekTasks.length > 0 ? Math.round((completedTasks / allWeekTasks.length) * 100) : 0;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Smart Weekly Planner</h3>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateWeek('prev')}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-gray-700 min-w-48 text-center">
                  {formatWeekRange(weekStart, weekEnd)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigateWeek('next')}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {!isCurrentWeek() && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToCurrentWeek}
                >
                  This Week
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => setShowQuickAdd(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Task
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Week Summary */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">{allWeekTasks.length}</div>
                <p className="text-xs text-gray-600">Due This Week</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{completedTasks}</div>
                <p className="text-xs text-gray-600">Completed</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{totalScheduledItems}</div>
                <p className="text-xs text-gray-600">Work Sessions</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <div className="text-sm font-medium text-gray-700">Week Progress</div>
                <div className="text-lg font-bold text-primary">{weekProgress}%</div>
              </div>
              <div className="w-16 h-16">
                <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#E5E7EB"
                    strokeWidth="2"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="hsl(245, 83%, 67%)"
                    strokeWidth="2"
                    strokeDasharray={`${weekProgress}, 100`}
                  />
                </svg>
              </div>
            </div>
          </div>

          {/* Daily Smart Schedule */}
          <div className="space-y-4 max-h-[600px] overflow-y-auto">
            {Object.entries(weeklyPlan).map(([dayKey, dayPlan]) => {
              const date = new Date(dayKey + 'T00:00:00');
              const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
              const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
              const isToday = date.toDateString() === new Date().toDateString();

              const hasItems = dayPlan.dueTasks.length > 0 || dayPlan.scheduledItems.length > 0;

              return (
                <div key={dayKey} className={cn(
                  "border rounded-lg p-4",
                  isToday ? "border-primary bg-primary/5" : "border-gray-200"
                )}>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className={cn(
                      "font-semibold",
                      isToday ? "text-primary" : "text-gray-700"
                    )}>
                      {dayName}
                      {isToday && <span className="ml-2 text-xs bg-primary text-white px-2 py-1 rounded">Today</span>}
                    </h4>
                    <span className="text-sm text-gray-500">{dayDate}</span>
                  </div>

                  {!hasItems ? (
                    <p className="text-sm text-gray-500 italic">No tasks or work sessions</p>
                  ) : (
                    <div className="space-y-3">
                      {/* Due Tasks */}
                      {dayPlan.dueTasks.length > 0 && (
                        <div className="space-y-2">
                          <h5 className="text-xs font-semibold text-red-700 flex items-center">
                            <CalendarDays className="h-3 w-3 mr-1" />
                            DUE TODAY
                          </h5>
                          {dayPlan.dueTasks.map((task) => (
                            <div
                              key={`due-${task.id}`}
                              className="flex items-center space-x-3 p-2 bg-red-50 border border-red-200 rounded"
                            >
                              <Checkbox
                                checked={task.status === "completed"}
                                onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                                disabled={updateTaskMutation.isPending}
                                className="h-4 w-4"
                              />

                              <div className="flex-1">
                                <p className={cn(
                                  "text-sm font-medium",
                                  task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"
                                )}>
                                  {task.title}
                                </p>
                                <div className="flex items-center space-x-2 mt-1">
                                  <Badge className="bg-red-600 text-white text-xs">
                                    DUE
                                  </Badge>
                                  <span className="text-xs text-gray-500">
                                    {new Date(task.dueDate).toLocaleTimeString("en-US", { 
                                      hour: "numeric", 
                                      minute: "2-digit" 
                                    })} • +{task.xpReward} XP
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center space-x-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingTask(task)}
                                  className="h-6 w-6 p-0"
                                >
                                  <Edit className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteTaskMutation.mutate(task.id)}
                                  disabled={deleteTaskMutation.isPending}
                                  className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Scheduled Work Sessions */}
                      {dayPlan.scheduledItems.length > 0 && (
                        <div className="space-y-2">
                          <h5 className="text-xs font-semibold text-blue-700 flex items-center">
                            <Clock className="h-3 w-3 mr-1" />
                            RECOMMENDED WORK SESSIONS
                          </h5>
                          {dayPlan.scheduledItems.map((item, index) => {
                            const sessionColor = getSessionColor(item.sessionType, item.originalTask, date);
                            return (
                              <div
                                key={`scheduled-${item.taskId}-${index}`}
                                className={`flex items-center space-x-3 p-2 rounded border ${sessionColor}`}
                              >
                                <div className="flex items-center space-x-1">
                                  {getSessionIcon(item.sessionType)}
                                </div>

                                <div className="flex-1">
                                  <p className="text-sm font-medium text-gray-900">
                                    {item.description}
                                  </p>
                                  <div className="flex items-center space-x-2 mt-1">
                                    <Badge className={`text-xs ${sessionColor}`}>
                                      {item.sessionType.toUpperCase()}
                                    </Badge>
                                    <span className="text-xs text-gray-500">
                                      {item.originalTask.priority} priority • Due {new Date(item.originalTask.dueDate).toLocaleDateString()}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <QuickAddTask 
        open={showQuickAdd} 
        onOpenChange={setShowQuickAdd} 
      />

      <EditTask
        task={editingTask}
        open={!!editingTask}
        onOpenChange={(open) => !open && setEditingTask(null)}
      />
    </>
  );
}
