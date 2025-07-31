import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowRight, Clock, Target, Edit, Trash2, Play, BookOpen, CheckCircle, Circle, Edit3 } from "lucide-react";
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

  // Get today's scheduled items (both due tasks and recommended work sessions)
  const todayItems = useMemo(() => {
    const today = new Date();
    const todayKey = today.toISOString().split('T')[0];

    // Get actual tasks due today
    const dueTasks = allTasks?.filter(task => {
      const taskDate = new Date(task.dueDate);
      return taskDate.toDateString() === today.toDateString();
    }) || [];

    // Get task IDs that are due today
    const dueTaskIds = new Set(dueTasks.map(task => task.id));

    // Get scheduled work sessions for today, excluding tasks that are already due
    const scheduledItems = (taskSchedule[todayKey] || []).filter(item => 
      !dueTaskIds.has(item.taskId)
    );

    return { dueTasks, scheduledItems };
  }, [allTasks, taskSchedule]);

  // Track completed work sessions locally
  const [completedSessions, setCompletedSessions] = useState<Set<string>>(new Set());

  const handleSessionComplete = (sessionId: string, completed: boolean) => {
    setCompletedSessions(prev => {
      const newSet = new Set(prev);
      if (completed) {
        newSet.add(sessionId);
      } else {
        newSet.delete(sessionId);
      }
      return newSet;
    });
  };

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

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };

  const getSessionIcon = (sessionType: string) => {
    switch (sessionType) {
      case 'start': return <Play className="h-3 w-3 text-green-600" />;
      case 'work': return <BookOpen className="h-3 w-3 text-blue-600" />;
      case 'review': return <CheckCircle className="h-3 w-3 text-yellow-600" />;
      case 'due': return <Clock className="h-3 w-3 text-red-600" />;
      default: return <Circle className="h-3 w-3 text-gray-600" />;
    }
  };

  const getSessionColor = (sessionType: string) => {
    switch (sessionType) {
      case 'start': return 'bg-green-100 text-green-800 border-green-200';
      case 'work': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'review': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'due': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-32"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalItems = todayItems.dueTasks.length + todayItems.scheduledItems.length;
  const completedTasks = todayItems.dueTasks.filter(t => t.status === "completed").length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">Today's Plan</h3>
          </div>
          <Link href="/weekly-planner">
            <Button variant="ghost" size="sm">
              <span className="mr-2">View All</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>

      <CardContent className="h-80 overflow-y-auto space-y-4">
        {/* Due Today Section */}
        <div>
          <h4 className="text-sm font-semibold text-red-700 flex items-center mb-3">
            <CalendarDays className="h-4 w-4 mr-2" />
            Due Today
          </h4>
          {todayItems.dueTasks.length > 0 ? (
            <div className="space-y-2">
              {todayItems.dueTasks.map(task => (
                <div
                  key={task.id}
                  className="flex items-center space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg"
                >
                  <Checkbox
                    checked={task.status === "completed"}
                    onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                    disabled={updateTaskMutation.isPending}
                    className="h-4 w-4"
                  />

                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <h5 className={`font-medium text-sm ${task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                        {task.title}
                      </h5>
                      <Badge className="bg-red-600 text-white text-xs">
                        DUE
                      </Badge>
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <span>Due: {formatTime(task.dueDate)}</span>
                      <span>•</span>
                      <span>+{task.xpReward} XP</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingTask(task)}
                    >
                      <Edit3 className="h-3 w-3 text-gray-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">No tasks due today</p>
          )}
        </div>

        {/* Recommended Work Sessions Section */}
        <div>
          <h4 className="text-sm font-semibold text-blue-700 flex items-center mb-3">
            <Clock className="h-4 w-4 mr-2" />
            Recommended Work Sessions
          </h4>
          {todayItems.scheduledItems.length > 0 ? (
            <div className="space-y-2">
              {todayItems.scheduledItems.map((item, index) => {
                const sessionId = `${item.taskId}-${index}`;
                const isCompleted = completedSessions.has(sessionId);

                return (
                  <div
                    key={sessionId}
                    className="flex items-center space-x-3 p-3 bg-blue-50 border border-blue-200 rounded-lg"
                  >
                    <Checkbox
                      checked={isCompleted}
                      onCheckedChange={(checked) => handleSessionComplete(sessionId, !!checked)}
                      className="h-4 w-4"
                    />

                    <div className="flex items-center space-x-2">
                      {getSessionIcon(item.sessionType)}
                      <Badge className={`text-xs ${getSessionColor(item.sessionType)}`}>
                        {item.sessionType.toUpperCase()}
                      </Badge>
                    </div>

                    <div className="flex-1">
                      <h5 className={`font-medium text-sm ${isCompleted ? "text-gray-500 line-through" : "text-gray-900"}`}>
                        {item.description}
                      </h5>
                      <div className="flex items-center space-x-2 text-xs text-gray-500 mt-1">
                        <span>Priority: {item.originalTask.priority}</span>
                        <span>•</span>
                        <span>Due: {new Date(item.originalTask.dueDate).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">No work sessions recommended for today</p>
          )}
        </div>

        {totalItems === 0 && (
          <div className="text-center py-8 text-gray-500">
            <p className="text-sm">No tasks or work sessions planned for today</p>
          </div>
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