
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDateTime, getPriorityColor, cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useState, useMemo } from "react";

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

export default function CalendarWidget() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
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

  // Calculate week boundaries
  const weekStart = useMemo(() => getStartOfWeek(currentWeek), [currentWeek]);
  const weekEnd = useMemo(() => getEndOfWeek(currentWeek), [currentWeek]);

  // Filter tasks for current week and group by day
  const weeklyTasks = useMemo(() => {
    if (!tasks) return [];
    
    return tasks.filter(task => {
      const taskDate = new Date(task.dueDate);
      return taskDate >= weekStart && taskDate <= weekEnd;
    }).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }, [tasks, weekStart, weekEnd]);

  // Group tasks by day
  const tasksByDay = useMemo(() => {
    const grouped: { [key: string]: Task[] } = {};
    
    // Initialize all days of the week
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      const dayKey = day.toISOString().split('T')[0];
      grouped[dayKey] = [];
    }
    
    // Group tasks by day
    weeklyTasks.forEach(task => {
      const taskDate = new Date(task.dueDate);
      const dayKey = taskDate.toISOString().split('T')[0];
      if (grouped[dayKey]) {
        grouped[dayKey].push(task);
      }
    });
    
    return grouped;
  }, [weeklyTasks, weekStart]);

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

  const formatWeekRange = (start: Date, end: Date) => {
    const startStr = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const endStr = end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return `${startStr} - ${endStr}`;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-500";
      case "medium": return "bg-yellow-500";
      case "low": return "bg-green-500";
      default: return "bg-primary";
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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Weekly View</h3>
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
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 max-h-96 overflow-y-auto">
          {Object.entries(tasksByDay).map(([dayKey, dayTasks]) => {
            const date = new Date(dayKey + 'T00:00:00');
            const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
            const dayDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            const isToday = date.toDateString() === new Date().toDateString();
            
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
                  </h4>
                  <span className="text-sm text-gray-500">{dayDate}</span>
                </div>
                
                {dayTasks.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No tasks</p>
                ) : (
                  <div className="space-y-2">
                    {dayTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center space-x-3 p-2 bg-white rounded border"
                      >
                        <Checkbox
                          checked={task.status === "completed"}
                          onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                          disabled={updateTaskMutation.isPending}
                          className="h-4 w-4"
                        />
                        
                        <div className={`w-2 h-2 ${getPriorityColor(task.priority)} rounded-full`}></div>
                        
                        <div className="flex-1">
                          <p className={cn(
                            "text-sm font-medium",
                            task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"
                          )}>
                            {task.title}
                          </p>
                          <div className="flex items-center space-x-2 mt-1">
                            <Badge className={`text-xs ${
                              task.status === "completed" 
                                ? "bg-gray-200 text-gray-600" 
                                : getPriorityColor(task.priority) === "bg-red-500" 
                                  ? "bg-red-100 text-red-800"
                                  : getPriorityColor(task.priority) === "bg-yellow-500"
                                    ? "bg-yellow-100 text-yellow-800"
                                    : "bg-green-100 text-green-800"
                            }`}>
                              {task.status === "completed" ? "Completed" : task.priority}
                            </Badge>
                            <span className="text-xs text-gray-500">
                              {new Date(task.dueDate).toLocaleTimeString("en-US", { 
                                hour: "numeric", 
                                minute: "2-digit" 
                              })} • +{task.xpReward} XP
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
