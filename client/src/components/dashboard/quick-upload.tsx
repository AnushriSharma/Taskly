import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { CloudUpload } from "lucide-react";

export default function QuickUpload() {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      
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
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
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
      handleFileUpload(files[0]);
    }
  };

  const handleFileUpload = (file: File) => {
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

    uploadMutation.mutate(file);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Card className="border-2 border-primary/20 shadow-lg">
      <CardHeader className="pb-3">
        <h3 className="text-xl font-bold text-gray-900 flex items-center">
          <CloudUpload className="mr-3 h-6 w-6 text-primary" />
          📚 Upload Syllabus
        </h3>
        <p className="text-sm text-gray-600 font-medium">
          Automatically extract assignments and deadlines
        </p>
      </CardHeader>
      <CardContent>
        <div
          className={`border-3 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
            isDragOver 
              ? "border-primary bg-primary/10 shadow-inner" 
              : "border-primary/40 hover:border-primary hover:bg-primary/5 hover:shadow-md"
          } ${uploadMutation.isPending ? "opacity-50 pointer-events-none" : ""}`}
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onClick={handleClick}
        >
          <CloudUpload className="mx-auto text-primary mb-4" size={48} />
          <p className="text-lg font-bold text-gray-900 mb-2">
            {uploadMutation.isPending ? "🔄 Uploading..." : "📄 Drop your syllabus here"}
          </p>
          <p className="text-sm text-gray-600 font-medium mb-3">
            or click to browse files
          </p>
          <div className="bg-gray-50 rounded-lg p-3 max-w-xs mx-auto">
            <p className="text-xs text-gray-500">
              Supports: PDF, DOC, DOCX, TXT
            </p>
            <p className="text-xs text-gray-500">
              Max size: 10MB
            </p>
          </div>
          
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
            className="hidden"
          />
        </div>
      </CardContent>
    </Card>
  );
}
