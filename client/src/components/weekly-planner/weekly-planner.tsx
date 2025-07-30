import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit3, Trash2, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDate, formatTime, getPriorityColor, getTaskStatusColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import QuickAddTask from "@/components/modals/quick-add-task";
import EditTask from "@/components/modals/edit-task";

// Helper function to get start of week (Monday)
const getStartOfWeek = (date: Date): Date => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
  return new Date(d.setDate(diff));
};

// Helper function to get end of week (Sunday)
const getEndOfWeek = (date: Date): Date => {
  const startOfWeek = getStartOfWeek(date);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return endOfWeek;
};

// Helper function to format week range
const formatWeekRange = (startDate: Date, endDate: Date): string => {
  const start = startDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const end = endDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${start} - ${end}`;
};

export default function WeeklyPlanner() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Calculate week boundaries
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), [currentWeek]);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), [currentWeek]);

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Filter tasks for current week
  const weeklyTasks = useMemo(() => {
    if (!allTasks) return [];

    return allTasks.filter(task => {
      const taskDate = new Date(task.dueDate);
      return taskDate >= weekStart && taskDate <= weekEnd;
    }).sort((a, b) => {
      // Sort by status (incomplete first), then by due date
      if (a.status === "completed" && b.status !== "completed") return 1;
      if (a.status !== "completed" && b.status === "completed") return -1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });
  }, [allTasks, weekStart, weekEnd]);

  // Group tasks by day
  const tasksByDay = useMemo(() => {
    const groups: Record<string, Task[]> = {};

    // Initialize all days of the week
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const dayKey = day.toISOString().split('T')[0];
      groups[dayKey] = [];
    }

    // Group tasks by day
    weeklyTasks.forEach(task => {
      const taskDate = new Date(task.dueDate);
      const dayKey = taskDate.toISOString().split('T')[0];
      if (groups[dayKey]) {
        groups[dayKey].push(task);
      }
    });

    return groups;
  }, [weeklyTasks, weekStart]);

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
      toast({
        title: "Task deleted",
        description: "Task has been successfully deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };

  const handleStatusChange = (taskId: string, status: Task["status"]) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status }
    });
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newWeek = new Date(currentWeek);
    if (direction === 'prev') {
      newWeek.setDate(currentWeek.getDate() - 7);
    } else {
      newWeek.setDate(currentWeek.getDate() + 7);
    }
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

  if (isLoading) {
    return (
      <Card className="h-96">
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-48"></div>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-100 rounded-lg"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const weekProgress = weeklyTasks.length > 0 
    ? Math.round((weeklyTasks.filter(t => t.status === "completed").length / weeklyTasks.length) * 100)
    : 0;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Weekly Planner</h3>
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
                <div className="text-2xl font-bold text-primary">{weeklyTasks.length}</div>
                <p className="text-xs text-gray-600">Total Tasks</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {weeklyTasks.filter(t => t.status === "completed").length}
                </div>
                <p className="text-xs text-gray-600">Completed</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {weeklyTasks.filter(t => t.status !== "completed").length}
                </div>
                <p className="text-xs text-gray-600">Remaining</p>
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

          {/* Daily Tasks */}
          <div className="space-y-4">
            {weeklyTasks.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Calendar className="mx-auto mb-3 text-gray-400" size={32} />
                <p>No tasks scheduled for this week</p>
                <p className="text-sm">Add some tasks to get started!</p>
              </div>
            ) : (
              Object.entries(tasksByDay).map(([dayKey, dayTasks]) => {
                const date = new Date(dayKey + 'T00:00:00');
                const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
                const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                const isToday = date.toDateString() === new Date().toDateString();

                return (
                  <div key={dayKey} className={`border rounded-lg ${isToday ? 'ring-2 ring-primary/20 bg-primary/5' : ''}`}>
                    <div className={`px-4 py-2 border-b ${isToday ? 'bg-primary/10' : 'bg-gray-50'}`}>
                      <div className="flex items-center justify-between">
                        <h4 className={`font-medium ${isToday ? 'text-primary' : 'text-gray-900'}`}>
                          {dayName} - {dayDate}
                          {isToday && <span className="ml-2 text-xs bg-primary text-white px-2 py-1 rounded">Today</span>}
                        </h4>
                        <span className="text-sm text-gray-500">
                          {dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      {dayTasks.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-2">No tasks for this day</p>
                      ) : (
                        dayTasks.map(task => (
                          <div
                            key={task.id}
                            className="flex items-center space-x-3 p-3 border rounded-lg hover:shadow-sm transition-shadow"
                          >
                            <Checkbox
                              checked={task.status === "completed"}
                              onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                              disabled={updateTaskMutation.isPending}
                              className="h-5 w-5"
                            />

                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <h5 className={`font-medium ${task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                                  {task.title}
                                </h5>
                                <Badge className={getPriorityColor(task.priority)}>
                                  {task.priority}
                                </Badge>
                                <Badge className={getTaskStatusColor(task.status)}>
                                  {task.status.replace("_", " ")}
                                </Badge>
                              </div>
                              <div className="flex items-center space-x-4 text-sm text-gray-500">
                                <span>Due: {formatTime(task.dueDate)}</span>
                                <span>•</span>
                                <span>+{task.xpReward} XP</span>
                              </div>
                            </div>

                            <div className="flex items-center space-x-2">
                              <Select
                                value={task.status}
                                onValueChange={(status) => handleStatusChange(task.id, status as Task["status"])}
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="not_started">Not Started</SelectItem>
                                  <SelectItem value="in_progress">In Progress</SelectItem>
                                  <SelectItem value="completed">Completed</SelectItem>
                                  <SelectItem value="submitted">Submitted</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingTask(task)}
                              >
                                <Edit3 className="h-4 w-4 text-gray-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteTaskMutation.mutate(task.id)}
                                disabled={deleteTaskMutation.isPending}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })
            )}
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