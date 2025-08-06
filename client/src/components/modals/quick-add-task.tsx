
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { Course, InsertTask, Task } from "@shared/schema";
import { BookOpen, FileText, Presentation, Calculator, PenTool } from "lucide-react";

interface QuickAddTaskProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const taskTemplates = [
  {
    id: "essay",
    title: "Essay Assignment",
    icon: <PenTool className="h-5 w-5" />,
    description: "Research paper or essay",
    priority: "medium",
    xpReward: 40,
    defaultDescription: "Research, outline, and write essay"
  },
  {
    id: "exam",
    title: "Exam/Test",
    icon: <FileText className="h-5 w-5" />,
    description: "Test or examination",
    priority: "high",
    xpReward: 30,
    defaultDescription: "Study and prepare for exam"
  },
  {
    id: "presentation",
    title: "Presentation",
    icon: <Presentation className="h-5 w-5" />,
    description: "Class presentation or project",
    priority: "medium",
    xpReward: 35,
    defaultDescription: "Prepare slides and practice presentation"
  },
  {
    id: "homework",
    title: "Homework",
    icon: <BookOpen className="h-5 w-5" />,
    description: "Regular homework assignment",
    priority: "low",
    xpReward: 20,
    defaultDescription: "Complete assigned problems/questions"
  },
  {
    id: "project",
    title: "Project",
    icon: <Calculator className="h-5 w-5" />,
    description: "Long-term project",
    priority: "high",
    xpReward: 60,
    defaultDescription: "Complete project requirements"
  }
];

export default function QuickAddTask({ open, onOpenChange }: QuickAddTaskProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    courseId: "none",
    parentTaskId: "none",
    dueDate: "",
    priority: "medium",
    xpReward: 30,
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: courses } = useQuery<Course[]>({
    queryKey: ["/api/courses"],
  });

  const { data: tasks } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const createTaskMutation = useMutation({
    mutationFn: async (taskData: InsertTask) => {
      const response = await apiRequest("POST", "/api/tasks", taskData);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create task");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Task created!",
        description: "Your task has been added successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      onOpenChange(false);
      resetForm();
    },
    onError: (error: Error) => {
      let errorMessage = "Failed to create task. Please try again.";
      
      if (error.message.includes("complete all fields")) {
        errorMessage = "Please complete all fields before submitting.";
      } else if (error.message.includes("Invalid due date")) {
        errorMessage = "Please select a valid due date.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      courseId: "none",
      parentTaskId: "none",
      dueDate: "",
      priority: "medium",
      xpReward: 30,
    });
    setSelectedTemplate(null);
  };

  const selectTemplate = (template: typeof taskTemplates[0]) => {
    setSelectedTemplate(template.id);
    setFormData({
      ...formData,
      title: template.title,
      description: template.defaultDescription,
      priority: template.priority,
      xpReward: template.xpReward,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Client-side validation
    if (!formData.title.trim()) {
      toast({
        title: "Missing title",
        description: "Please enter a task title.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.dueDate) {
      toast({
        title: "Missing due date",
        description: "Please select a due date.",
        variant: "destructive",
      });
      return;
    }

    const selectedDate = new Date(formData.dueDate);
    const now = new Date();
    
    if (isNaN(selectedDate.getTime())) {
      toast({
        title: "Invalid date",
        description: "Please select a valid due date.",
        variant: "destructive",
      });
      return;
    }

    if (selectedDate < now) {
      toast({
        title: "Invalid due date",
        description: "Due date cannot be in the past.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please log in to create tasks.",
        variant: "destructive",
      });
      return;
    }

    const taskData: InsertTask = {
      userId: user.id,
      title: formData.title.trim(),
      description: formData.description.trim() || undefined,
      courseId: formData.courseId && formData.courseId !== "none" ? formData.courseId : null,
      parentTaskId: formData.parentTaskId && formData.parentTaskId !== "none" ? formData.parentTaskId : null,
      dueDate: selectedDate,
      priority: formData.priority as "low" | "medium" | "high",
      status: "not_started",
      xpReward: formData.xpReward,
    };

    createTaskMutation.mutate(taskData);
  };

  const handlePriorityChange = (priority: string) => {
    let xpReward = 30;
    switch (priority) {
      case "high":
        xpReward = 50;
        break;
      case "medium":
        xpReward = 30;
        break;
      case "low":
        xpReward = 15;
        break;
    }
    setFormData({ ...formData, priority, xpReward });
  };

  const handleParentTaskChange = (parentTaskId: string) => {
    if (parentTaskId !== "none" && tasks) {
      // Find the parent task and inherit its priority
      const parentTask = tasks.find(task => task.id === parentTaskId);
      if (parentTask) {
        handlePriorityChange(parentTask.priority);
        setFormData({ ...formData, parentTaskId, priority: parentTask.priority });
        return;
      }
    }
    setFormData({ ...formData, parentTaskId });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Task</DialogTitle>
          <DialogDescription>
            Choose a template or create a custom task for your assignment.
          </DialogDescription>
        </DialogHeader>
        
        {!selectedTemplate && (
          <div className="space-y-4">
            <h3 className="font-semibold">Choose a template:</h3>
            <div className="grid grid-cols-2 gap-3">
              {taskTemplates.map((template) => (
                <Card 
                  key={template.id}
                  className="cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => selectTemplate(template)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start space-x-3">
                      <div className="text-primary">
                        {template.icon}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{template.title}</h4>
                        <p className="text-xs text-gray-600 mt-1">{template.description}</p>
                        <div className="flex items-center space-x-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {template.priority} priority
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            +{template.xpReward} XP
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => setSelectedTemplate("custom")}
            >
              Create Custom Task
            </Button>
          </div>
        )}

        {selectedTemplate && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">Task Title</Label>
              <Input
                id="title"
                placeholder="Enter task title..."
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </div>

            <div>
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Add task details, requirements, or notes..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="course">Course (Optional)</Label>
              <Select
                value={formData.courseId}
                onValueChange={(courseId) => setFormData({ ...formData, courseId })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a course..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No course selected</SelectItem>
                  {courses?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="parentTask">Parent Task (Optional)</Label>
              <Select
                value={formData.parentTaskId}
                onValueChange={handleParentTaskChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No parent task" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No parent task</SelectItem>
                  {tasks?.filter(task => !task.parentTaskId).map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      {task.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="dueDate">Due Date</Label>
              <Input
                id="dueDate"
                type="datetime-local"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                required
              />
            </div>

            <div>
              <Label htmlFor="priority">Priority</Label>
              <Select
                value={formData.priority}
                onValueChange={handlePriorityChange}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low Priority</SelectItem>
                  <SelectItem value="medium">Medium Priority</SelectItem>
                  <SelectItem value="high">High Priority</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="xpReward">XP Reward</Label>
              <Input
                id="xpReward"
                type="number"
                min="1"
                max="200"
                value={formData.xpReward}
                onChange={(e) => setFormData({ ...formData, xpReward: parseInt(e.target.value) || 15 })}
                placeholder="Enter XP reward..."
              />
            </div>

            <div className="flex space-x-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                className="flex-1"
                onClick={() => setSelectedTemplate(null)}
              >
                Back to Templates
              </Button>
              <Button 
                type="submit" 
                className="flex-1"
                disabled={createTaskMutation.isPending}
              >
                {createTaskMutation.isPending ? "Creating..." : "Create Task"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
