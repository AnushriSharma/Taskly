import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Plus, Bell } from "lucide-react";
import StatsCards from "@/components/dashboard/stats-cards";
import WeeklyPlannerWidget from "@/components/dashboard/weekly-planner-widget";
import QuickUpload from "@/components/dashboard/quick-upload";
import SmartUpload from "@/components/dashboard/smart-upload";
import CalendarWidget from "@/components/dashboard/calendar-widget";
import AchievementsWidget from "@/components/dashboard/achievements-widget";
import ProgressOverview from "@/components/dashboard/progress-overview";
import QuickAddTask from "@/components/modals/quick-add-task";
import WelcomeTour from "@/components/onboarding/welcome-tour";
import SetupForm from "@/components/onboarding/setup-form";
import { useAuth } from "@/lib/auth";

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

  const { data: stats } = useQuery({
    queryKey: ["/api/stats"],
  });

  return (
    <>
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
            <p className="text-gray-600 mt-1">
              Welcome back! You have {stats?.todaysPendingTasks || 0} tasks due today.
            </p>
          </div>
          <div className="flex items-center space-x-4">
            {/* Notifications */}
            <div className="relative">
              <Button variant="ghost" size="icon">
                <Bell className="h-5 w-5" />
                {stats?.dueToday > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {stats.dueToday}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      <div className="p-8 space-y-8">
        {/* Stats Cards */}
        <StatsCards />

        {/* Quick Actions */}
        <div className="flex justify-center">
          <Button onClick={() => setShowQuickAdd(true)} size="lg" className="px-8 py-3">
            <Plus className="mr-2 h-5 w-5" />
            Quick Add Task
          </Button>
        </div>

        {/* Smart Upload Section */}
        <div className="mb-8">
          <SmartUpload user={user} />
        </div>

        {/* Weekly Planner */}
        <div className="mb-8">
          <WeeklyPlannerWidget />
        </div>

        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <CalendarWidget />
          </div>

          {/* Sidebar Widgets */}
          <div className="space-y-6">
            <AchievementsWidget />
          </div>
        </div>

        {/* Progress Overview */}
        <ProgressOverview />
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
    </>
  );
}