
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface SetupFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const majors = [
  "Computer Science", "Engineering", "Business", "Psychology", "Biology",
  "Chemistry", "Mathematics", "English", "History", "Art", "Other"
];

export default function SetupForm({ open, onOpenChange }: SetupFormProps) {
  const [formData, setFormData] = useState({
    major: "",
    currentSemester: "",
    studyGoals: "",
    courseCount: "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateUserMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("PATCH", "/api/user", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile updated!",
        description: "Your preferences have been saved.",
      });
      localStorage.setItem("taskly_setup_completed", "true");
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserMutation.mutate(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>Complete Your Profile</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="major">Major/Field of Study</Label>
            <Select
              value={formData.major}
              onValueChange={(major) => setFormData({ ...formData, major })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select your major or field of study..." />
              </SelectTrigger>
              <SelectContent>
                {majors.map((major) => (
                  <SelectItem key={major} value={major}>
                    {major}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="currentSemester">Current Academic Period</Label>
            <Input
              id="currentSemester"
              placeholder="e.g., Fall 2024, Spring 2025, Year 2"
              value={formData.currentSemester}
              onChange={(e) => setFormData({ ...formData, currentSemester: e.target.value })}
            />
          </div>

          <div>
            <Label htmlFor="courseCount">Number of Courses This Term</Label>
            <Input
              id="courseCount"
              type="number"
              min="1"
              max="20"
              placeholder="How many courses are you taking? (e.g., 4)"
              value={formData.courseCount}
              onChange={(e) => setFormData({ ...formData, courseCount: e.target.value })}
            />
          </div>

          <div>
            <Label htmlFor="studyGoals">Academic Goals (Optional)</Label>
            <Input
              id="studyGoals"
              placeholder="e.g., Graduate with honors, Maintain 3.5+ GPA, Pass all courses"
              value={formData.studyGoals}
              onChange={(e) => setFormData({ ...formData, studyGoals: e.target.value })}
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              className="flex-1"
              onClick={() => {
                localStorage.setItem("taskly_setup_completed", "true");
                onOpenChange(false);
              }}
            >
              Skip for now
            </Button>
            <Button 
              type="submit" 
              className="flex-1"
              disabled={updateUserMutation.isPending}
            >
              {updateUserMutation.isPending ? "Saving..." : "Complete Setup"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
