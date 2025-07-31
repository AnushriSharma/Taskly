import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Plus, Bell, CloudUpload } from "lucide-react";
import StatsCards from "@/components/dashboard/stats-cards";
import WeeklyPlannerWidget from "@/components/dashboard/weekly-planner-widget";
import QuickUpload from "@/components/dashboard/quick-upload";
import CalendarWidget from "@/components/dashboard/calendar-widget";
import AchievementsWidget from "@/components/dashboard/achievements-widget";
import ProgressOverview from "@/components/dashboard/progress-overview";
import QuickAddTask from "@/components/modals/quick-add-task";
import WelcomeTour from "@/components/onboarding/welcome-tour";
import SetupForm from "@/components/onboarding/setup-form";
import { useAuth } from "@/lib/auth";
import type { User } from "@shared/schema";

interface StatsData {
  todaysPendingTasks: number;
  weeklyPendingTasks: number;
  weeklyXP: number;
  studyStreak: number;
  dueToday: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showWelcomeTour, setShowWelcomeTour] = useState(false);
  const [showSetupForm, setShowSetupForm] = useState(false);

  useEffect(() => {
    // Check if user needs onboarding
    const tourCompleted = localStorage.getItem("taskly_tour_completed");
    const setupCompleted = localStorage.getItem("taskly_setup_completed");

    if (!tourCompleted) {
      setShowWelcomeTour(true);
    } else if (!setupCompleted && user) {
      setShowSetupForm(true);
    }
  }, [user]);

  const handleTourComplete = () => {
    setShowWelcomeTour(false);
    if (!localStorage.getItem("taskly_setup_completed")) {
      setShowSetupForm(true);
    }
  };

  const { data: stats } = useQuery<StatsData>({
    queryKey: ["/api/stats"],
  });

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">Dashboard</h2>
            <p className="text-gray-600 mt-1 text-sm sm:text-base hidden sm:block">
              Welcome back! You have {stats?.todaysPendingTasks || 0} tasks due today.
            </p>
          </div>
          <div className="flex items-center space-x-2 sm:space-x-4 flex-shrink-0">
            {/* Notifications */}
            <div className="relative">
              <Button variant="ghost" size="icon">
                <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                {(stats?.dueToday ?? 0) > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center text-[10px] sm:text-xs">
                    {stats?.dueToday ?? 0}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 lg:space-y-8">
        {/* Stats Cards */}
        <StatsCards />

        

          {/* Today's Plan and Weekly Planner Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
            {/* Today's Plan (Calendar Widget) */}
            <div>
              <CalendarWidget />
            </div>

            {/* Weekly Planner */}
            <div>
              <WeeklyPlannerWidget />
            </div>
          </div>

          {/* Upload Section */}
          <div id="upload-area">
            <QuickUpload />
          </div>

          {/* Achievements Widget */}
          <div>
            <AchievementsWidget />
          </div>

          {/* Enhanced Action Buttons */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Quick Add Task Button with Preview */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Quick Add Task</h3>
                <Button onClick={() => setShowQuickAdd(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Task
                </Button>
              </div>
              <div className="space-y-3 text-sm text-gray-600">
                <div className="flex items-center justify-between">
                  <span>Assignment:</span>
                  <span className="font-medium">Click to specify</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Due Date:</span>
                  <span className="font-medium">To be set</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Priority:</span>
                  <span className="px-2 py-1 bg-gray-100 rounded-full text-xs font-medium">Medium</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>XP Reward:</span>
                  <span className="font-medium text-blue-600">+30 XP</span>
                </div>
              </div>
            </div>

            {/* Upload Syllabus Button */}
            <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Upload Syllabus</h3>
                <Button 
                  onClick={() => document.querySelector('#upload-area')?.scrollIntoView({ behavior: 'smooth' })}
                  variant="outline" 
                  size="sm"
                >
                  <CloudUpload className="h-4 w-4 mr-2" />
                  Upload
                </Button>
              </div>
              <p className="text-sm text-gray-600">
                Upload your course syllabus to automatically generate tasks and assignments with smart parsing.
              </p>
            </div>
          </div>

        {/* Progress Overview */}
          <ProgressOverview />
        </div>
      </div>

      {/* Quick Add Task Modal */}
      <QuickAddTask 
        open={showQuickAdd} 
        onOpenChange={setShowQuickAdd} 
      />

      {/* Onboarding Components */}
      <WelcomeTour 
        open={showWelcomeTour} 
        onOpenChange={handleTourComplete}
      />

      <SetupForm
        open={showSetupForm}
        onOpenChange={setShowSetupForm}
      />
    </div>
  );
}