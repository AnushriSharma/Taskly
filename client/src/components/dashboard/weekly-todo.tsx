import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Edit, CheckCircle } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDateTime, getPriorityColor, cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

export default function WeeklyTodo() {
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
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
  });

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };

  // Sort tasks: incomplete first, then by due date, then completed
  const sortedTasks = tasks?.sort((a, b) => {
    if (a.status === "completed" && b.status !== "completed") return 1;
    if (a.status !== "completed" && b.status === "completed") return -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  }) || [];

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-48"></div>
        </CardHeader>
        <CardContent className="space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="animate-pulse h-20 bg-gray-100 rounded-lg"></div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">This Week's Tasks</h3>
          <Button variant="ghost" size="sm">
            View All
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {sortedTasks.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>No tasks found. Add some tasks to get started!</p>
          </div>
        ) : (
          sortedTasks.map((task) => {
            const isCompleted = task.status === "completed";
            const priorityClass = isCompleted ? "task-completed" : `priority-${task.priority}`;
            
            return (
              <div
                key={task.id}
                className={cn(
                  "flex items-center space-x-4 p-4 rounded-lg border transition-all",
                  priorityClass
                )}
              >
                <Checkbox
                  checked={isCompleted}
                  onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
                  disabled={updateTaskMutation.isPending}
                  className="h-5 w-5"
                />
                
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <h4 className={cn(
                      "font-medium",
                      isCompleted ? "text-gray-500 line-through" : "text-gray-900"
                    )}>
                      {task.title}
                    </h4>
                    <Badge className={getPriorityColor(isCompleted ? "completed" : task.priority)}>
                      {isCompleted ? "Completed" : `${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority`}
                    </Badge>
                  </div>
                  <p className={cn(
                    "text-sm mt-1",
                    isCompleted ? "text-gray-500" : "text-gray-600"
                  )}>
                    Due: {formatDateTime(task.dueDate)}
                  </p>
                  <div className="flex items-center space-x-2 mt-2">
                    <span className="text-xs text-gray-500">
                      {isCompleted ? "Earned:" : "Reward:"}
                    </span>
                    <span className={cn(
                      "text-xs font-medium",
                      isCompleted ? "text-accent" : "text-primary"
                    )}>
                      +{task.xpReward} XP
                    </span>
                  </div>
                </div>
                
                {isCompleted ? (
                  <div className="text-accent">
                    <CheckCircle size={20} />
                  </div>
                ) : (
                  <Button variant="ghost" size="icon">
                    <Edit size={16} />
                  </Button>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
