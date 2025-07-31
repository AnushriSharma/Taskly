
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CloudUpload, Upload, CheckCircle } from "lucide-react";
import QuickUpload from "./quick-upload";
import type { Syllabus } from "@shared/schema";

interface AuthUser {
  id: string;
  username: string;
  email: string;
  name: string;
  major: string | null;
  courseCount: number | null;
  level: number;
  xp: number;
  studyStreak: number;
  darkMode: boolean;
}

interface SmartUploadProps {
  user: AuthUser | undefined;
}

export default function SmartUpload({ user }: SmartUploadProps) {
  const [showFullUpload, setShowFullUpload] = useState(false);

  const { data: syllabi } = useQuery<Syllabus[]>({
    queryKey: ["/api/syllabus"],
  });

  const uploadedCount = syllabi?.length || 0;
  const targetCount = user?.courseCount || 0;
  const isUploadComplete = uploadedCount >= targetCount;
  const progressPercentage = targetCount > 0 ? Math.min((uploadedCount / targetCount) * 100, 100) : 0;

  // Show prominent upload widget until target is reached
  if (!isUploadComplete && targetCount > 0) {
    return (
      <div className="space-y-4">
        {/* Progress indicator */}
        <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-blue-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-semibold text-gray-900">
                📚 Upload Your Syllabi
              </h3>
              <span className="text-sm font-medium text-primary">
                {uploadedCount}/{targetCount} completed
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
              <div 
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <p className="text-sm text-gray-600">
              Upload {targetCount - uploadedCount} more {targetCount - uploadedCount === 1 ? 'syllabus' : 'syllabi'} to automatically extract all your assignments and deadlines.
            </p>
          </CardContent>
        </Card>

        {/* Full upload component */}
        <QuickUpload />
      </div>
    );
  }

  // Show compact upload button after target is reached
  return (
    <div className="flex items-center justify-center">
      <Button 
        onClick={() => setShowFullUpload(!showFullUpload)}
        variant="outline"
        className="flex items-center space-x-2"
      >
        {isUploadComplete ? (
          <CheckCircle className="h-4 w-4 text-green-600" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
        <span>Upload Syllabus</span>
      </Button>

      {showFullUpload && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Upload Syllabus</h2>
              <Button variant="ghost" onClick={() => setShowFullUpload(false)}>
                ×
              </Button>
            </div>
            <QuickUpload />
          </div>
        </div>
      )}
    </div>
  );
}
