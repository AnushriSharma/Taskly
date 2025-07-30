import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { Course, InsertTask } from "@shared/schema";

interface QuickAddTaskProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function QuickAddTask({ open, onOpenChange }: QuickAddTaskProps) {
  const [formData, setFormData] = useState({
    title: "",
    courseId: "none",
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

  const createTaskMutation = useMutation({
    mutationFn: async (taskData: InsertTask) => {
      console.log("Sending task data with token:", {
        taskData,
        token: localStorage.getItem("taskly_token")?.substring(0, 20) + "..."
      });
      
      const response = await apiRequest("POST", "/api/tasks", taskData);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error("Task creation failed:", errorData);
        throw new Error(errorData.error || "Failed to create task");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      console.log("Task created successfully:", data);
      toast({
        title: "Task created!",
        description: "Your task has been added successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      onOpenChange(false);
      setFormData({
        title: "",
        courseId: "none",
        dueDate: "",
        priority: "medium",
        xpReward: 30,
      });
    },
    onError: (error: Error) => {
      console.error("Task creation error:", error);
      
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Client-side validation
    if (!formData.title.trim()) {
      console.log("Validation failed: Missing title");
      toast({
        title: "Missing title",
        description: "Please enter a task title.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.dueDate) {
      console.log("Validation failed: Missing due date");
      toast({
        title: "Missing due date",
        description: "Please select a due date.",
        variant: "destructive",
      });
      return;
    }

    // Validate due date is not in the past
    const selectedDate = new Date(formData.dueDate);
    const now = new Date();
    
    if (isNaN(selectedDate.getTime())) {
      console.log("Validation failed: Invalid due date format");
      toast({
        title: "Invalid date",
        description: "Please select a valid due date.",
        variant: "destructive",
      });
      return;
    }

    if (selectedDate < now) {
      console.log("Validation failed: Due date in the past");
      toast({
        title: "Invalid due date",
        description: "Due date cannot be in the past.",
        variant: "destructive",
      });
      return;
    }

    console.log("Creating task with data:", {
      title: formData.title,
      dueDate: formData.dueDate,
      priority: formData.priority,
      courseId: formData.courseId,
      user: user
    });

    if (!user) {
      console.error("No user found - authentication required");
      toast({
        title: "Authentication required",
        description: "Please log in to create tasks.",
        variant: "destructive",
      });
      return;
    }

    console.log("Authenticated user:", user);

    const taskData: InsertTask = {
      userId: user.id,
      title: formData.title.trim(),
      courseId: formData.courseId && formData.courseId !== "none" ? formData.courseId : null,
      dueDate: selectedDate,
      priority: formData.priority as "low" | "medium" | "high",
      status: "not_started",
      xpReward: formData.xpReward,
    };

    console.log("Sending task data:", taskData);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Add Task</DialogTitle>
          <DialogDescription>
            Add a new task with title, course, due date, and XP reward.
          </DialogDescription>
        </DialogHeader>
        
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
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              disabled={createTaskMutation.isPending}
            >
              {createTaskMutation.isPending ? "Adding..." : "Add Task"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
