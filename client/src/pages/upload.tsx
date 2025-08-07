import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CloudUpload, FileText, CheckCircle, Eye, Plus, Calendar, AlertCircle, Trash2 } from "lucide-react";
import { Course, Syllabus } from "@shared/schema";

interface ParsedAssignment {
  title: string;
  description: string;
  dueDate: string;
  priority: "low" | "medium" | "high";
  xpReward: number;
}

interface ParsedSyllabus {
  courseName: string;
  courseCode: string;
  assignments: ParsedAssignment[];
  totalAssignments: number;
}

export default function Upload() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [parsedSyllabus, setParsedSyllabus] = useState<ParsedSyllabus | null>(null);
  const [syllabusId, setSyllabusId] = useState<string>("");
  const [selectedAssignments, setSelectedAssignments] = useState<ParsedAssignment[]>([]);
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [editableAssignments, setEditableAssignments] = useState<ParsedAssignment[]>([]);
  const [editableCourseName, setEditableCourseName] = useState("");
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseCode, setNewCourseCode] = useState("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: courses } = useQuery<Course[]>({
    queryKey: ["/api/courses"],
  });

  const { data: syllabi } = useQuery<Syllabus[]>({
    queryKey: ["/api/syllabus"],
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, courseId }: { file: File; courseId?: string }) => {
      const formData = new FormData();
      formData.append("file", file);
      if (courseId) formData.append("courseId", courseId);

      const token = localStorage.getItem("taskly_token");
      const headers: HeadersInit = {};

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch("/api/syllabus/upload", {
        method: "POST",
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Upload failed");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload successful!",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/syllabus"] });

      // Set parsed data for review
      setParsedSyllabus(data.parsedSyllabus);
      setSyllabusId(data.syllabus.id);
      setSelectedAssignments(data.parsedSyllabus.assignments || []);
      setEditableAssignments(data.parsedSyllabus.assignments || []);
      setEditableCourseName(data.parsedSyllabus.courseName || "");
      setShowReviewDialog(true);

      setSelectedFile(null);
      setSelectedCourse("");
    },
    onError: () => {
      toast({
        title: "Upload failed",
        description: "Please try again with a valid file.",
        variant: "destructive",
      });
    },
  });

  const createCourseMutation = useMutation({
    mutationFn: async (courseData: { name: string; code: string }) => {
      const response = await fetch("/api/courses", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("taskly_token")}`
        },
        body: JSON.stringify(courseData),
      });

      if (!response.ok) {
        throw new Error("Failed to create course");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Course created!",
        description: `${data.name} has been added to your courses.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      setSelectedCourse(data.id);
      setShowCreateCourse(false);
      setNewCourseName("");
      setNewCourseCode("");
    },
    onError: () => {
      toast({
        title: "Failed to create course",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const createTasksMutation = useMutation({
    mutationFn: async ({ syllabusId, courseId, assignments }: { 
      syllabusId: string; 
      courseId: string; 
      assignments: ParsedAssignment[] 
    }) => {
      const token = localStorage.getItem("taskly_token");
      const headers: HeadersInit = { "Content-Type": "application/json" };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`/api/syllabus/${syllabusId}/create-tasks`, {
        method: "POST",
        headers,
        body: JSON.stringify({ 
          courseId, 
          selectedAssignments: assignments 
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create tasks");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Tasks created!",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      setShowReviewDialog(false);
      setParsedSyllabus(null);
      setSelectedAssignments([]);
    },
    onError: () => {
      toast({
        title: "Failed to create tasks",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteSyllabusMutation = useMutation({
    mutationFn: async (syllabusId: string) => {
      const token = localStorage.getItem("taskly_token");
      const headers: HeadersInit = {};

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`/api/syllabus/${syllabusId}`, {
        method: "DELETE",
        headers,
      });

      if (!response.ok) {
        throw new Error("Failed to delete syllabus");
      }
    },
    onSuccess: () => {
      toast({
        title: "Syllabus deleted",
        description: "The syllabus has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/syllabus"] });
    },
    onError: () => {
      toast({
        title: "Failed to delete syllabus",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCreateTasks = () => {
    if (!selectedCourse || selectedCourse === "none") {
      toast({
        title: "Course not selected",
        description: "Please select a course to add tasks to.",
        variant: "destructive",
      });
      return;
    }

    if (!syllabusId) {
      toast({
        title: "No syllabus data",
        description: "Syllabus data is missing. Please try uploading again.",
        variant: "destructive",
      });
      return;
    }

    if (selectedAssignments.length === 0) {
      toast({
        title: "No assignments selected",
        description: "Please select at least one assignment to create tasks.",
        variant: "destructive",
      });
      return;
    }

    createTasksMutation.mutate({
      syllabusId,
      courseId: selectedCourse,
      assignments: editableAssignments.filter(a => 
        selectedAssignments.some(s => s.title === a.title)
      ),
    });
  };

  const toggleAssignment = (assignment: ParsedAssignment) => {
    setSelectedAssignments(prev => {
      const isSelected = prev.some(a => a.title === assignment.title);
      if (isSelected) {
        return prev.filter(a => a.title !== assignment.title);
      } else {
        return [...prev, assignment];
      }
    });
  };

  const updateAssignmentTitle = (index: number, newTitle: string) => {
    setEditableAssignments(prev => 
      prev.map((assignment, i) => 
        i === index ? { ...assignment, title: newTitle } : assignment
      )
    );
  };

  const updateAssignmentDueDate = (index: number, newDueDate: string) => {
    setEditableAssignments(prev => 
      prev.map((assignment, i) => 
        i === index ? { ...assignment, dueDate: newDueDate } : assignment
      )
    );
  };

  const updateAssignmentPriority = (index: number, newPriority: "low" | "medium" | "high") => {
    setEditableAssignments(prev => 
      prev.map((assignment, i) => 
        i === index ? { ...assignment, priority: newPriority } : assignment
      )
    );
  };

  const updateAssignmentXP = (index: number, newXP: number) => {
    setEditableAssignments(prev => 
      prev.map((assignment, i) => 
        i === index ? { ...assignment, xpReward: newXP } : assignment
      )
    );
  };

  const handleCreateCourse = () => {
    if (!newCourseName.trim()) {
      toast({
        title: "Course name required",
        description: "Please enter a course name.",
        variant: "destructive",
      });
      return;
    }

    createCourseMutation.mutate({
      name: newCourseName.trim(),
      code: newCourseCode.trim() || newCourseName.trim().toUpperCase(),
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      case "low": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileSelect = (file: File) => {
    const allowedTypes = ['application/pdf', 'text/plain'];

    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a PDF or TXT file.",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB
      toast({
        title: "File too large",
        description: "Please upload a file smaller than 10MB.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select a file to upload.",
        variant: "destructive",
      });
      return;
    }

    uploadMutation.mutate({
      file: selectedFile,
      courseId: selectedCourse && selectedCourse !== "none" ? selectedCourse : undefined,
    });
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Upload Syllabus</h2>
        <p className="text-gray-600 mt-1">Upload course syllabi to automatically extract assignments and deadlines</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upload Form */}
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold text-gray-900">Upload New Syllabus</h3>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Course Selection */}
              <div>
                <Label htmlFor="course">Course (Optional)</Label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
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

              {/* File Upload Area */}
              <div>
                <Label>Syllabus File</Label>
                <div
                  className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors mt-2 ${
                    isDragOver 
                      ? "border-primary bg-primary/5" 
                      : selectedFile 
                        ? "border-green-500 bg-green-50"
                        : "border-gray-300 hover:border-primary"
                  } ${uploadMutation.isPending ? "opacity-50 pointer-events-none" : ""}`}
                  onDrop={handleDrop}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onClick={() => document.getElementById('file-input')?.click()}
                >
                  {selectedFile ? (
                    <div className="space-y-2">
                      <CheckCircle className="mx-auto text-green-500" size={32} />
                      <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500">
                        {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <CloudUpload className="mx-auto text-gray-400" size={32} />
                      <p className="text-sm font-medium text-gray-900">
                        {uploadMutation.isPending ? "Uploading..." : "Drop your syllabus here or click to browse"}
                      </p>
                      <p className="text-xs text-gray-500">
                        PDF or TXT files (max 10MB)
                      </p>
                    </div>
                  )}

                  <Input
                    id="file-input"
                    type="file"
                    accept=".pdf,.txt"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelect(file);
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="flex space-x-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setSelectedFile(null);
                    setSelectedCourse("");
                  }}
                  disabled={uploadMutation.isPending}
                >
                  Clear
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={!selectedFile || uploadMutation.isPending}
                >
                  {uploadMutation.isPending ? "Uploading..." : "Upload & Parse"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Previously Uploaded Syllabi */}
        <Card>
          <CardHeader>
            <h3 className="text-lg font-semibold text-gray-900">Upload History</h3>
          </CardHeader>
          <CardContent>
            {syllabi?.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <FileText className="mx-auto mb-3 text-gray-400" size={32} />
                <p>No syllabi uploaded yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {syllabi?.map((syllabus) => (
                  <div key={syllabus.id} className="flex items-center space-x-3 p-3 border rounded-lg">
                    <FileText className="text-gray-400" size={20} />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{syllabus.filename}</p>
                      <p className="text-sm text-gray-500">
                        Uploaded {new Date(syllabus.uploadedAt).toLocaleDateString()}
                      </p>
                      {syllabus.parsedData && (
                        <p className="text-xs text-green-600">
                          {JSON.parse(syllabus.parsedData).totalAssignments || 0} assignments detected
                        </p>
                      )}
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={deleteSyllabusMutation.isPending}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Syllabus</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete "{syllabus.filename}"? This will also delete all associated tasks and cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteSyllabusMutation.mutate(syllabus.id)}
                            className="bg-red-600 hover:bg-red-700"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Review Parsed Syllabus Dialog */}
      <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Eye className="w-5 h-5" />
              <span>Review Parsed Assignments</span>
            </DialogTitle>
          </DialogHeader>

          {parsedSyllabus && (
            <div className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="space-y-2">
                  <div>
                    <Label htmlFor="course-name">Course Name (editable)</Label>
                    <input
                      id="course-name"
                      type="text"
                      value={editableCourseName}
                      onChange={(e) => setEditableCourseName(e.target.value)}
                      className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <p className="text-blue-700">{parsedSyllabus.courseCode}</p>
                  <p className="text-sm text-blue-600 mt-1">
                    Found {parsedSyllabus.totalAssignments} assignments
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="review-course">Select Course for Tasks</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCreateCourse(true)}
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    Create New Course
                  </Button>
                </div>

                {showCreateCourse ? (
                  <div className="space-y-3 p-4 border rounded-lg bg-gray-50">
                    <div>
                      <Label htmlFor="new-course-name">Course Name</Label>
                      <input
                        id="new-course-name"
                        type="text"
                        value={newCourseName}
                        onChange={(e) => setNewCourseName(e.target.value)}
                        placeholder="e.g., Managing the Employment Relationship"
                        className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <Label htmlFor="new-course-code">Course Code</Label>
                      <input
                        id="new-course-code"
                        type="text"
                        value={newCourseCode}
                        onChange={(e) => setNewCourseCode(e.target.value)}
                        placeholder="e.g., COMM 203"
                        className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        onClick={handleCreateCourse}
                        disabled={createCourseMutation.isPending}
                        size="sm"
                      >
                        {createCourseMutation.isPending ? "Creating..." : "Create Course"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setShowCreateCourse(false)}
                        size="sm"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Choose course to add tasks to..." />
                    </SelectTrigger>
                    <SelectContent>
                      {courses?.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name} ({course.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div>
                <h4 className="font-medium mb-3">Select assignments to create as tasks (names are editable):</h4>
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {editableAssignments.map((assignment, index) => {
                    const isSelected = selectedAssignments.some(a => a.title === assignment.title);
                    return (
                      <div
                        key={index}
                        className={`p-4 border rounded-lg transition-colors ${
                          isSelected ? "border-primary bg-primary/5" : "border-gray-200"
                        }`}
                      >
                        <div className="flex items-start space-x-3">
                          <Checkbox 
                            checked={isSelected} 
                            onCheckedChange={() => toggleAssignment(assignment)}
                            className="mt-1"
                          />
                          <div className="flex-1 space-y-3">
                            <div>
                              <Label htmlFor={`task-title-${index}`} className="text-xs text-gray-600">
                                Task Title
                              </Label>
                              <input
                                id={`task-title-${index}`}
                                type="text"
                                value={assignment.title}
                                onChange={(e) => updateAssignmentTitle(index, e.target.value)}
                                className="w-full px-2 py-1 text-sm font-medium border border-gray-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent mt-1"
                              />
                            </div>

                            <p className="text-sm text-gray-600">{assignment.description}</p>

                            <div className="grid grid-cols-3 gap-3">
                              <div>
                                <Label htmlFor={`due-date-${index}`} className="text-xs text-gray-600">
                                  Due Date
                                </Label>
                                <Input
                                  id={`due-date-${index}`}
                                  type="date"
                                  value={assignment.dueDate.split('T')[0]}
                                  onChange={(e) => updateAssignmentDueDate(index, e.target.value)}
                                  className="text-xs mt-1"
                                />
                              </div>

                              <div>
                                <Label htmlFor={`priority-${index}`} className="text-xs text-gray-600">
                                  Priority
                                </Label>
                                <Select
                                  value={assignment.priority}
                                  onValueChange={(value: "low" | "medium" | "high") => updateAssignmentPriority(index, value)}
                                >
                                  <SelectTrigger className="text-xs mt-1">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="low">Low</SelectItem>
                                    <SelectItem value="medium">Medium</SelectItem>
                                    <SelectItem value="high">High</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div>
                                <Label htmlFor={`xp-${index}`} className="text-xs text-gray-600">
                                  XP Reward
                                </Label>
                                <Input
                                  id={`xp-${index}`}
                                  type="number"
                                  min="1"
                                  max="200"
                                  value={assignment.xpReward}
                                  onChange={(e) => updateAssignmentXP(index, parseInt(e.target.value) || 15)}
                                  className="text-xs mt-1"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <p className="text-sm text-gray-600">
                  {selectedAssignments.length} of {parsedSyllabus.assignments.length} assignments selected
                </p>
                <div className="space-x-3">
                  <Button
                    variant="outline"
                    onClick={() => setShowReviewDialog(false)}
                    disabled={createTasksMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateTasks}
                    disabled={!selectedCourse || selectedCourse === "none" || selectedAssignments.length === 0 || createTasksMutation.isPending}
                  >
                    {createTasksMutation.isPending ? "Creating..." : `Create ${selectedAssignments.length} Task${selectedAssignments.length !== 1 ? 's' : ''}`}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}