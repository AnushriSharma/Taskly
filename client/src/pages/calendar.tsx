import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Task } from "@shared/schema";
import { formatDate, formatTime, getPriorityColor } from "@/lib/utils";

export default function Calendar() {
  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
          <div className="grid gap-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-gray-100 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Group tasks by date
  const groupedTasks = tasks?.reduce((groups: Record<string, Task[]>, task) => {
    const date = formatDate(task.dueDate);
    if (!groups[date]) groups[date] = [];
    groups[date].push(task);
    return groups;
  }, {}) || {};

  // Sort dates
  const sortedDates = Object.keys(groupedTasks).sort((a, b) => {
    const dateA = new Date(groupedTasks[a][0].dueDate);
    const dateB = new Date(groupedTasks[b][0].dueDate);
    return dateA.getTime() - dateB.getTime();
  });

  return (
    <div className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Calendar</h2>
        <p className="text-gray-600 mt-1">View all your assignments and deadlines</p>
      </div>

      <div className="space-y-6">
        {sortedDates.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-gray-500">No tasks scheduled. Add some tasks to see them here!</p>
            </CardContent>
          </Card>
        ) : (
          sortedDates.map(date => (
            <Card key={date}>
              <CardHeader>
                <h3 className="text-lg font-semibold text-gray-900">{date}</h3>
              </CardHeader>
              <CardContent className="space-y-3">
                {groupedTasks[date]
                  .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                  .map(task => (
                    <div key={task.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <h4 className={`font-medium ${task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                            {task.title}
                          </h4>
                          <Badge className={getPriorityColor(task.status === "completed" ? "completed" : task.priority)}>
                            {task.status === "completed" ? "Completed" : `${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority`}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          Due at {formatTime(task.dueDate)} • +{task.xpReward} XP
                        </p>
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
