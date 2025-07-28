import WeeklyPlanner from "@/components/weekly-planner/weekly-planner";

export default function WeeklyPlannerPage() {
  return (
    <div className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Weekly Planner</h2>
        <p className="text-gray-600 mt-1">
          Plan and manage your tasks for the week with an organized daily view
        </p>
      </div>
      
      <WeeklyPlanner />
    </div>
  );
}