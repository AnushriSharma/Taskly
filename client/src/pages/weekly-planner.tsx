import WeeklyPlanner from "@/components/weekly-planner/weekly-planner";

export default function WeeklyPlannerPage() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-shrink-0 p-4 sm:p-6 lg:p-8 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Weekly Planner</h2>
        <p className="text-gray-600 mt-1">Plan and manage your tasks for the week with an organized daily view</p>
      </div>
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-8">
        <WeeklyPlanner />
      </div>
    </div>
  );
}