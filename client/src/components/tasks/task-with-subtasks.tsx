
import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Task } from "@shared/schema";
import { formatDateTime, getPriorityColor, getTaskStatusColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

interface TaskWithSubtasksProps {
  task: Task;
  onAddSubtask: (parentTask: Task) => void;
}

export default function TaskWithSubtasks({ task, onAddSubtask }: TaskWithSubtasksProps) {
  const [expanded, setExpanded] = useState(false);
  const queryClient = useQueryClient();

  const { data: subtasks, isLoading } = useQuery<Task[]>({
    queryKey: [`/api/tasks/${task.id}/subtasks`],
    enabled: expanded,
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Task> }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/subtasks`] });
    },
  });

  const handleTaskComplete = (taskId: string, completed: boolean) => {
    updateTaskMutation.mutate({
      id: taskId,
      updates: { status: completed ? "completed" : "not_started" }
    });
  };

  const handleToggleExpanded = () => {
    setExpanded(!expanded);
  };

  const hasSubtasks = subtasks && subtasks.length > 0;
  const completedSubtasks = subtasks?.filter(subtask => subtask.status === "completed").length || 0;
  const totalSubtasks = subtasks?.length || 0;

  return (
    <div className="space-y-2">
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center space-x-3">
            <Checkbox
              checked={task.status === "completed"}
              onCheckedChange={(checked) => handleTaskComplete(task.id, !!checked)}
              disabled={updateTaskMutation.isPending}
            />
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggleExpanded}
              className="p-1"
            >
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
            
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-1">
                <h3 className={`font-semibold ${task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                  {task.title}
                </h3>
                <Badge className={getPriorityColor(task.priority)}>
                  {task.priority}
                </Badge>
                <Badge className={getTaskStatusColor(task.status)}>
                  {task.status.replace("_", " ")}
                </Badge>
                {hasSubtasks && (
                  <Badge variant="outline">
                    {completedSubtasks}/{totalSubtasks} subtasks
                  </Badge>
                )}
              </div>
              
              {task.description && (
                <p className="text-gray-600 text-sm mb-1">{task.description}</p>
              )}
              
              <div className="flex items-center space-x-4 text-sm text-gray-500">
                <span>Due: {formatDateTime(task.dueDate)}</span>
                <span>+{task.xpReward} XP</span>
              </div>
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => onAddSubtask(task)}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Subtask
            </Button>
          </div>
        </CardContent>
      </Card>

      {expanded && (
        <div className="ml-8 space-y-2">
          {isLoading ? (
            <div className="text-sm text-gray-500">Loading subtasks...</div>
          ) : hasSubtasks ? (
            subtasks.map(subtask => (
              <Card key={subtask.id} className="border-l-4 border-l-blue-200">
                <CardContent className="p-3">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      checked={subtask.status === "completed"}
                      onCheckedChange={(checked) => handleTaskComplete(subtask.id, !!checked)}
                      disabled={updateTaskMutation.isPending}
                    />
                    
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <h4 className={`font-medium ${subtask.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                          {subtask.title}
                        </h4>
                        <Badge className={getTaskStatusColor(subtask.status)} variant="outline">
                          {subtask.status.replace("_", " ")}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center space-x-4 text-xs text-gray-500">
                        <span>Due: {formatDateTime(subtask.dueDate)}</span>
                        <span>+{subtask.xpReward} XP</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-sm text-gray-500 p-3 border border-dashed border-gray-200 rounded text-center">
              No subtasks yet. Click "Add Subtask" to break this task into smaller steps.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
