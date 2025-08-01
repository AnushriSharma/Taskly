
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowRight, Clock, Target, Edit3, Play, BookOpen, CheckCircle, Circle } from "lucide-react";
import { Link } from "wouter";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateWeeklySchedule, TaskScheduleItem } from "@/lib/task-scheduler";
import EditTask from "@/components/modals/edit-task";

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
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Get current week boundaries
  const currentWeek = new Date();
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), []);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), []);

  // Generate smart schedule for all tasks
  const taskSchedule = useMemo(() => {
    if (!allTasks) return {};
    return generateWeeklySchedule(allTasks);
  }, [allTasks]);

  // Get all tasks due this week and combine with scheduled items
  const weeklyItems = useMemo(() => {
    if (!allTasks) return [];

    const items: Array<{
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
    }> = [];

    // Add all tasks due this week
    allTasks.forEach(task => {
      const taskDate = new Date(task.dueDate);
      if (taskDate >= weekStart && taskDate <= weekEnd) {
        items.push({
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
    });

    // Add scheduled work sessions for the week (excluding tasks already due)
    const dueTaskIds = new Set(items.map(item => item.task?.id));
    
    Object.entries(taskSchedule).forEach(([dateKey, sessionItems]) => {
      const date = new Date(dateKey + 'T00:00:00');
      if (date >= weekStart && date <= weekEnd) {
        sessionItems.forEach((sessionItem, index) => {
          // Only add sessions for tasks that aren't already due this week
          if (!dueTaskIds.has(sessionItem.taskId)) {
            items.push({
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

    // Sort by completion status, then by date, then by priority
    return items.sort((a, b) => {
      if (a.isCompleted && !b.isCompleted) return 1;
      if (!a.isCompleted && b.isCompleted) return -1;
      
      const dateCompare = a.dueDate.getTime() - b.dueDate.getTime();
      if (dateCompare !== 0) return dateCompare;
      
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority as keyof typeof priorityOrder] - priorityOrder[b.priority as keyof typeof priorityOrder];
    });
  }, [allTasks, taskSchedule, weekStart, weekEnd]);

  // Track completed work sessions locally
  const [completedSessions, setCompletedSessions] = useState<Set<string>>(new Set());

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

  const handleItemComplete = (item: typeof weeklyItems[0], completed: boolean) => {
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

  const getItemIcon = (item: typeof weeklyItems[0]) => {
    if (item.type === 'task') {
      return <Target className="h-3 w-3 text-red-600" />;
    }
    
    switch (item.sessionType) {
      case 'start': return <Play className="h-3 w-3 text-green-600" />;
      case 'work': return <BookOpen className="h-3 w-3 text-blue-600" />;
      case 'review': return <CheckCircle className="h-3 w-3 text-yellow-600" />;
      default: return <Circle className="h-3 w-3 text-gray-600" />;
    }
  };

  const getItemBadgeColor = (item: typeof weeklyItems[0]) => {
    if (item.type === 'task') {
      return 'bg-red-100 text-red-800 border-red-200';
    }
    
    switch (item.sessionType) {
      case 'start': return 'bg-green-100 text-green-800 border-green-200';
      case 'work': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'review': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getItemBadgeText = (item: typeof weeklyItems[0]) => {
    if (item.type === 'task') {
      return 'ASSIGNMENT';
    }
    return item.sessionType?.toUpperCase() || 'SESSION';
  };

  const isItemCompleted = (item: typeof weeklyItems[0]) => {
    if (item.type === 'task') {
      return item.isCompleted;
    }
    return completedSessions.has(item.id);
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

  const completedCount = weeklyItems.filter(item => isItemCompleted(item)).length;
  const totalCount = weeklyItems.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">Weekly Task Manager</h3>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">
              {completedCount}/{totalCount} completed
            </span>
            <Link href="/weekly-planner">
              <Button variant="ghost" size="sm">
                <span className="mr-2">View All</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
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

      <CardContent className="h-80 overflow-y-auto space-y-2">
        {weeklyItems.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p className="text-sm">No tasks or work sessions planned for this week</p>
          </div>
        ) : (
          weeklyItems.map(item => {
            const completed = isItemCompleted(item);
            const isOverdue = item.type === 'task' && item.dueDate < new Date() && !completed;
            
            return (
              <div
                key={item.id}
                className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${
                  completed 
                    ? 'bg-gray-50 border-gray-200' 
                    : isOverdue
                    ? 'bg-red-50 border-red-200'
                    : item.type === 'task'
                    ? 'bg-red-50 border-red-200'
                    : 'bg-blue-50 border-blue-200'
                }`}
              >
                <Checkbox
                  checked={completed}
                  onCheckedChange={(checked) => handleItemComplete(item, !!checked)}
                  disabled={updateTaskMutation.isPending}
                  className="h-4 w-4"
                />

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
                  <h5 className={`font-medium text-sm ${completed ? "text-gray-500 line-through" : "text-gray-900"}`}>
                    {item.title}
                  </h5>
                  <p className="text-xs text-gray-500 mt-1">
                    {item.description}
                  </p>
                </div>

                {item.type === 'task' && item.task && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingTask(item.task!)}
                  >
                    <Edit3 className="h-3 w-3 text-gray-500" />
                  </Button>
                )}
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
