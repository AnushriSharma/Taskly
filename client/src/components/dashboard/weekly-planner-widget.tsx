import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowRight, Target, Edit3, Trash2, ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor, getPriorityBackgroundColor, cn, getTaskTypeAndColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import EditTask from "@/components/modals/edit-task";
import { getTaskDisplayTitle, hasSubtasks, getParentTaskProgress } from "@/lib/task-utils";
import { useNavigate } from "wouter";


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

export default function WeeklyPlannerWidget() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek);
    startOfWeek.setHours(0, 0, 0, 0);
    return startOfWeek;
  });


  const [editingTask, setEditingTask] = useState<Task | null>(null);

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
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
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

  // Calculate current week
  const weekStart = currentWeekStart;
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  // Week navigation functions
  const navigateWeek = (direction: 'prev' | 'next') => {
    setCurrentWeekStart(prev => {
      const newWeekStart = new Date(prev);
      newWeekStart.setDate(prev.getDate() + (direction === 'next' ? 7 : -7));
      return newWeekStart;
    });
  };

  const formatWeekRange = (start: Date, end: Date): string => {
    const startStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const endStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `${startStr} - ${endStr}`;
  };

  // Generate smart schedule for the week
  const weeklyPlan = useMemo(() => {
    if (!allTasks) return {};

    const plan: { [key: string]: Array<{
      id: string;
      type: 'task';
      task: Task;
      dueDate: Date;
      priority: string;
      title: string;
      description: string;
      isCompleted: boolean;
    }> } = {};

    // Create plan for each day of the week
    for (let i = 0; i < 7; i++) {
      const currentDay = new Date(weekStart);
      currentDay.setDate(weekStart.getDate() + i);
      const dayKey = currentDay.toISOString().split('T')[0];
      plan[dayKey] = [];
    }

    // Filter tasks for this week
    const weekTasks = allTasks.filter(task => {
      const taskDate = new Date(task.dueDate);
      return taskDate >= weekStart && taskDate <= weekEnd;
    });

    // Add all tasks due this week
    weekTasks.forEach(task => {
      const taskDate = new Date(task.dueDate);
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
    });

    // Add scheduled work sessions (excluding tasks already due this week)
    // This section would typically come from another query or data source,
    // and needs to be integrated based on how your schedule data is structured.
    // For demonstration, we'll assume taskSchedule is available and structured.
    // const { data: taskSchedule } = useQuery<Record<string, { start: Date; end: Date; title: string }[]>>({
    //   queryKey: ["/api/schedule", weekStart.toISOString(), weekEnd.toISOString()],
    // });

    // Placeholder for taskSchedule if not fetched
    const taskSchedule: Record<string, { start: Date; end: Date; title: string }[]> = {};

    Object.entries(taskSchedule).forEach(([dateKey, sessionItems]) => {
      const date = new Date(dateKey + 'T00:00:00');
      if (date >= weekStart && date <= weekEnd && plan[dateKey]) {
        sessionItems.forEach(session => {
          plan[dateKey].push({
            id: `session-${dateKey}-${session.title}`, // Unique ID for session
            type: 'task', // Or a new type like 'session' if your system supports it
            task: {} as Task, // Placeholder for task object
            dueDate: session.start,
            priority: 'medium', // Default priority for sessions
            title: session.title,
            description: `Scheduled: ${formatTime(session.start)} - ${formatTime(session.end)}`,
            isCompleted: false, // Sessions are not completed in the same way tasks are
          });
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
  }, [allTasks, weekStart, weekEnd]);


  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Task> }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleTaskComplete = (task: Task, completed: boolean) => {
    updateTaskMutation.mutate({
      id: task.id,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };


  const getTaskIcon = (task: Task, title: string) => {
    const taskInfo = getTaskTypeAndColor(task.taskType || 'other', title);
    return <Target className={`h-3 w-3 ${taskInfo.icon}`} />;
  };

  const getTaskBadgeColor = (task: Task, title: string) => {
    const taskInfo = getTaskTypeAndColor(task.taskType || 'other', title);
    return taskInfo.color;
  };

  const getTaskBadgeText = (task: Task, title: string) => {
    const taskInfo = getTaskTypeAndColor(task.taskType || 'other', title);
    return taskInfo.type;
  };


  if (isLoading) {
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
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/weekly-planner')}
                className="text-xs ml-2"
              >
                View All <ArrowUpRight className="h-3 w-3 ml-1" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Calculate totals across all days
  const allTaskItems = Object.values(weeklyPlan).flat();
  const completedCount = allTaskItems.filter(task => task.isCompleted).length;
  const totalCount = allTaskItems.length;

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
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/weekly-planner')}
              className="text-xs ml-2"
            >
              View All <ArrowUpRight className="h-3 w-3 ml-1" />
            </Button>
          </div>
        </div>
        {totalCount > 0 && (
          <div className="mt-2">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${(completedCount / totalCount) * 100}%` }}
              ></div>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="h-80 overflow-y-auto space-y-3">
        {totalCount === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p className="text-sm">No tasks planned for this week</p>
          </div>
        ) : (
          Object.entries(weeklyPlan).map(([dayKey, dayItems]) => {
            const date = new Date(dayKey + 'T00:00:00');
            const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
            const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            const isToday = date.toDateString() === new Date().toDateString();

            if (dayItems.length === 0) return null;

            return (
              <div key={dayKey} className="space-y-2">
                <div className={cn(
                  "flex items-center space-x-2 px-2 py-1 rounded",
                  isToday ? "bg-primary/10" : "bg-gray-50"
                )}>
                  <h4 className={cn(
                    "text-sm font-semibold",
                    isToday ? "text-primary" : "text-gray-700"
                  )}>
                    {dayName} {dayDate}
                  </h4>
                  {isToday && <Badge className="text-xs bg-primary text-white">Today</Badge>}
                </div>

                <div className="space-y-2 pl-2">
                  {dayItems.map(item => {
                    const completed = item.isCompleted;
                    const isOverdue = item.dueDate < new Date() && !completed;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center space-x-3 p-2 rounded-lg border transition-all ${
                          completed
                            ? 'bg-gray-50 border-gray-200'
                            : isOverdue
                            ? 'bg-red-50 border-red-200'
                            : getPriorityBackgroundColor(item.priority)
                        }`}
                      >
                        <Checkbox
                          checked={completed}
                          onCheckedChange={(checked) => handleTaskComplete(item.task, !!checked)}
                          disabled={updateTaskMutation.isPending}
                          className="h-4 w-4"
                        />

                        <div className="flex items-center space-x-2">
                          {getTaskIcon(item.task, item.title)}
                          <Badge className={`text-xs ${getTaskBadgeColor(item.task, item.title)}`}>
                            {getTaskBadgeText(item.task, item.title)}
                          </Badge>
                          <Badge className={getPriorityColor(item.priority)}>
                            {item.priority.toUpperCase()}
                          </Badge>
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
                            onClick={() => setEditingTask(item.task)}
                            className="h-6 w-6 p-0"
                          >
                            <Edit3 className="h-3 w-3 text-gray-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteTaskMutation.mutate(item.task.id)}
                            disabled={deleteTaskMutation.isPending}
                            className="h-6 w-6 p-0 text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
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
    </Card>
  );
}