
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, BookOpen, Calendar, Trophy, Upload } from "lucide-react";

interface WelcomeTourProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const tourSteps = [
  {
    title: "Welcome to Taskly!",
    description: "Your academic task management system that helps you stay organized and motivated.",
    icon: <BookOpen className="h-12 w-12 text-primary" />,
  },
  {
    title: "Create & Manage Tasks",
    description: "Add assignments, set due dates, and track your progress with our intuitive task system.",
    icon: <Calendar className="h-12 w-12 text-primary" />,
  },
  {
    title: "Upload Syllabi",
    description: "Upload your course syllabi and let AI automatically extract assignments for you.",
    icon: <Upload className="h-12 w-12 text-primary" />,
  },
  {
    title: "Earn XP & Achievements",
    description: "Complete tasks to earn XP, level up, and unlock achievements as you progress.",
    icon: <Trophy className="h-12 w-12 text-primary" />,
  },
];

export default function WelcomeTour({ open, onOpenChange }: WelcomeTourProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const nextStep = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const completeTour = () => {
    localStorage.setItem("taskly_tour_completed", "true");
    onOpenChange(false);
  };

  const step = tourSteps[currentStep];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>Getting Started</DialogTitle>
        </DialogHeader>
        
        <Card>
          <CardContent className="p-6 text-center">
            <div className="flex justify-center mb-4">
              {step.icon}
            </div>
            <h3 className="text-xl font-semibold mb-2">{step.title}</h3>
            <p className="text-gray-600 mb-6">{step.description}</p>
            
            <div className="flex justify-center space-x-2 mb-6">
              {tourSteps.map((_, index) => (
                <div
                  key={index}
                  className={`h-2 w-2 rounded-full ${
                    index === currentStep ? "bg-primary" : "bg-gray-300"
                  }`}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-between pt-4">
          <Button
            variant="outline"
            onClick={prevStep}
            disabled={currentStep === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-2" />
            Previous
          </Button>
          
          {currentStep === tourSteps.length - 1 ? (
            <Button onClick={completeTour}>
              Get Started
            </Button>
          ) : (
            <Button onClick={nextStep}>
              Next
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
