import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Task } from "@shared/schema";
import { formatDateTime } from "@/lib/utils";

export default function CalendarWidget() {
  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Get today's tasks
  const today = new Date();
  const todayTasks = tasks?.filter(task => {
    const dueDate = new Date(task.dueDate);
    return dueDate.toDateString() === today.toDateString() && task.status !== "completed";
  }).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) || [];

  // Get upcoming tasks (next 7 days, not completed, not today)
  const upcomingTasks = tasks?.filter(task => {
    const dueDate = new Date(task.dueDate);
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return task.status !== "completed" && dueDate >= tomorrow && dueDate <= sevenDaysFromNow;
  }).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) || [];

  const getEventColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-500";
      case "medium": return "bg-yellow-500";
      case "low": return "bg-green-500";
      default: return "bg-primary";
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-24"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse h-12 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Calendar & Today's Tasks</h3>
          <Button variant="ghost" size="sm">
            View Full
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Today's Tasks Section */}
        {todayTasks.length > 0 && (
          <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
            <h4 className="font-semibold text-primary mb-3 flex items-center">
              📅 Due Today ({todayTasks.length})
            </h4>
            <div className="space-y-2">
              {todayTasks.map((task) => (
                <div key={task.id} className="flex items-center space-x-3 p-2 bg-white rounded border">
                  <div className={`w-3 h-3 ${getEventColor(task.priority)} rounded-full`}></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{task.title}</p>
                    <p className="text-xs text-gray-500">{formatDateTime(task.dueDate)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming Tasks */}
        <div>
          <h4 className="font-medium text-gray-700 mb-3">Upcoming This Week</h4>
          <div className="space-y-3">
            {upcomingTasks.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                {todayTasks.length > 0 ? "No other tasks this week" : "No upcoming tasks in the next 7 days"}
              </p>
            ) : (
              upcomingTasks.slice(0, 4).map((task) => (
                <div key={task.id} className="flex items-center space-x-3">
                  <div className={`w-3 h-3 ${getEventColor(task.priority)} rounded-full`}></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{task.title}</p>
                    <p className="text-xs text-gray-500">{formatDateTime(task.dueDate)}</p>
                  </div>
                </div>
              ))
            )}
            
            {upcomingTasks.length > 4 && (
              <p className="text-xs text-gray-500 text-center pt-2">
                +{upcomingTasks.length - 4} more upcoming tasks
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
