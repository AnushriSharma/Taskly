import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { Task } from "@shared/schema";
import { formatTime, getPriorityColor } from "@/lib/utils";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Calendar() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-shrink-0 p-4 sm:p-6 lg:p-8 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Calendar</h2>
        <p className="text-gray-600 mt-1">View all your assignments and deadlines</p>
      </div>
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-8">
        <CalendarWidget />
      </div>
    </div>
  );
}

function CalendarWidget() {
  const [currentDate, setCurrentDate] = useState(new Date());

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Get calendar data for current month
  const calendarData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // First day of the month
    const firstDay = new Date(year, month, 1);
    // Last day of the month
    const lastDay = new Date(year, month + 1, 0);

    // Start from the beginning of the week containing the first day
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    // End at the end of the week containing the last day
    const endDate = new Date(lastDay);
    endDate.setDate(endDate.getDate() + (6 - endDate.getDay()));

    const weeks = [];
    let currentWeekStart = new Date(startDate);

    while (currentWeekStart <= endDate) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date(currentWeekStart);
        date.setDate(date.getDate() + i);
        week.push(date);
      }
      weeks.push(week);
      currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }

    return { weeks, month, year };
  }, [currentDate]);

  // Group tasks by date
  const tasksByDate = useMemo(() => {
    if (!tasks) return {};

    return tasks.reduce((groups: Record<string, Task[]>, task) => {
      const taskDate = new Date(task.dueDate);
      const dateKey = `${taskDate.getFullYear()}-${taskDate.getMonth()}-${taskDate.getDate()}`;

      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(task);
      return groups;
    }, {});
  }, [tasks]);

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isCurrentMonth = (date: Date) => {
    return date.getMonth() === calendarData.month;
  };

  const getTasksForDate = (date: Date) => {
    const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return tasksByDate[dateKey] || [];
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
          <div className="h-96 bg-gray-100 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Calendar</h2>
          <p className="text-gray-600 mt-1">View all your assignments and deadlines</p>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center space-x-4">
          <Button variant="outline" size="sm" onClick={() => navigateMonth('prev')}>
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center space-x-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">
              {MONTHS[calendarData.month]} {calendarData.year}
            </h3>
          </div>

          <Button variant="outline" size="sm" onClick={() => navigateMonth('next')}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardContent className="p-0">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 border-b">
            {DAYS.map(day => (
              <div key={day} className="p-4 text-center font-medium text-gray-700 bg-gray-50">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Weeks */}
          {calendarData.weeks.map((week, weekIndex) => (
            <div key={weekIndex} className="grid grid-cols-7 border-b last:border-b-0">
              {week.map((date, dayIndex) => {
                const dayTasks = getTasksForDate(date);
                const incompleteTasks = dayTasks.filter(t => t.status !== "completed");
                const completedTasks = dayTasks.filter(t => t.status === "completed");

                return (
                  <div
                    key={dayIndex}
                    className={`min-h-[160px] p-2 border-r last:border-r-0 ${
                      !isCurrentMonth(date) 
                        ? 'bg-gray-50 text-gray-400' 
                        : isToday(date) 
                          ? 'bg-primary/5 border-primary border-2' 
                          : 'bg-white'
                    }`}
                  >
                    {/* Date Number */}
                    <div className={`text-sm mb-2 ${
                      isToday(date) 
                        ? 'font-bold text-primary' 
                        : isCurrentMonth(date) 
                          ? 'font-medium text-gray-900' 
                          : 'text-gray-400'
                    }`}>
                      {date.getDate()}
                    </div>

                    {/* Tasks */}
                    <div className="space-y-1">
                      {/* Show up to 2 incomplete tasks with full info */}
                      {incompleteTasks.slice(0, 2).map(task => (
                        <div
                          key={task.id}
                          className={`text-xs p-2 rounded ${getPriorityColor(task.priority)} cursor-pointer hover:opacity-80 leading-tight mb-1`}
                          title={`${task.title} - Due: ${formatTime(task.dueDate)}`}
                        >
                          <div className="break-words font-medium">
                            {task.title}
                          </div>
                          <div className="text-xs opacity-75 mt-1">
                            {formatTime(task.dueDate)}
                          </div>
                        </div>
                      ))}

                      {/* Show completed tasks with different styling */}
                      {completedTasks.slice(0, 1).map(task => (
                        <div
                          key={task.id}
                          className="text-xs p-2 rounded bg-green-100 text-green-800 opacity-75 cursor-pointer leading-tight mb-1"
                          title={`${task.title} - Completed`}
                        >
                          <div className="break-words font-medium">
                            ✓ {task.title}
                          </div>
                          <div className="text-xs opacity-75 mt-1">
                            Completed
                          </div>
                        </div>
                      ))}

                      {/* Show "and X more" if there are more tasks */}
                      {dayTasks.length > 3 && (
                        <div className="text-xs text-gray-500 p-1 font-medium">
                          +{dayTasks.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Today's Tasks Summary */}
      {(() => {
        const today = new Date();
        const todayTasks = getTasksForDate(today);

        if (todayTasks.length === 0) return null;

        return (
          <Card className="mt-6">
            <CardHeader>
              <h3 className="text-lg font-semibold text-gray-900">Today's Tasks</h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {todayTasks.map(task => (
                <div key={task.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h4 className={`font-medium ${task.status === "completed" ? "text-gray-500 line-through" : "text-gray-900"}`}>
                        {task.title}
                      </h4>
                      <Badge className={getPriorityColor(task.status === "completed" ? "completed" : task.priority)}>
                        {task.status === "completed" ? "Completed" : task.priority}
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
        );
      })()}
    </div>
  );
}