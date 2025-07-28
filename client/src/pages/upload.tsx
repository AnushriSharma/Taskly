import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CloudUpload, FileText, CheckCircle } from "lucide-react";
import { Course, Syllabus } from "@shared/schema";

export default function Upload() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  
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
      
      const response = await fetch("/api/syllabus/upload", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error("Upload failed");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload successful!",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/syllabus"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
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

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileSelect = (file: File) => {
    const allowedTypes = ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a PDF, DOC, DOCX, or TXT file.",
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
      courseId: selectedCourse || undefined,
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
                    <SelectItem value="">No course selected</SelectItem>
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
                        PDF, DOC, DOCX, or TXT files (max 10MB)
                      </p>
                    </div>
                  )}
                  
                  <Input
                    id="file-input"
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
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
                          {JSON.parse(syllabus.parsedData).length} assignments detected
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
