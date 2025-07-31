import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allTasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Get current week boundaries
  const currentWeek = new Date();
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), []);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), []);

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

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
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

  const weekProgress = weeklyTasks.length > 0 
    ? Math.round((weeklyTasks.filter(t => t.status === "completed").length / weeklyTasks.length) * 100)
    : 0;

  // Show only upcoming tasks (limit to 4 for widget)
  const upcomingTasks = weeklyTasks.filter(task => task.status !== "completed").slice(0, 4);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">This Week</h3>
          </div>
          <Link href="/weekly-planner">
            <Button variant="ghost" size="sm">
              <span className="mr-2">View All</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Week Progress */}
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center space-x-3">
            <div className="text-center">
              <div className="text-lg font-bold text-primary">{weeklyTasks.length}</div>
              <p className="text-xs text-gray-600">Total</p>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-green-600">
                {weeklyTasks.filter(t => t.status === "completed").length}
              </div>
              <p className="text-xs text-gray-600">Done</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-medium text-gray-700">Progress</div>
            <div className="text-lg font-bold text-primary">{weekProgress}%</div>
          </div>
        </div>

        {/* Upcoming Tasks */}
        <div className="space-y-3">
          {upcomingTasks.length === 0 ? (
            <div className="text-center py-4 text-gray-500">
              {weeklyTasks.length === 0 ? (
                <p className="text-sm">No tasks scheduled for this week</p>
              ) : (
                <p className="text-sm">All tasks completed this week! 🎉</p>
              )}
            </div>
          ) : (
            upcomingTasks.map(task => {
              const isToday = new Date(task.dueDate).toDateString() === new Date().toDateString();
              
              return (
                <div
                  key={task.id}
                  className={`flex items-center space-x-3 p-3 border rounded-lg ${
                    isToday ? 'border-primary bg-primary/5' : ''
                  }`}
                >
                  <Checkbox
                    checked={task.status === "completed"}
                    onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                    disabled={updateTaskMutation.isPending}
                    className="h-4 w-4"
                  />
                  
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <h5 className="font-medium text-gray-900 text-sm">
                        {task.title}
                      </h5>
                      <Badge className={`${getPriorityColor(task.priority)} text-xs`}>
                        {task.priority}
                      </Badge>
                      {isToday && (
                        <Badge className="bg-primary text-white text-xs">
                          Today
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-gray-500">
                      <span>Due: {formatTime(task.dueDate)}</span>
                      <span>•</span>
                      <span>+{task.xpReward} XP</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          
          {weeklyTasks.filter(task => task.status !== "completed").length > 4 && (
            <div className="text-center pt-2">
              <Link href="/weekly-planner">
                <Button variant="outline" size="sm">
                  View {weeklyTasks.filter(task => task.status !== "completed").length - 4} more tasks
                </Button>
              </Link>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}