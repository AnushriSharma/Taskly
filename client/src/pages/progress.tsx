import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Course, User, Task } from "@shared/schema";
import { calculateXpToNextLevel } from "@/lib/utils";
import { TrendingUp, Award, Target, Calendar } from "lucide-react";

export default function Progress() {
  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const { data: courses } = useQuery<Course[]>({
    queryKey: ["/api/courses"],
  });

  const { data: tasks } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/stats"],
  });

  const xpProgress = user ? calculateXpToNextLevel(user.xp) : { current: 0, next: 1000, progress: 0 };

  // Calculate completion rates
  const completionRate = tasks?.length ? 
    Math.round((tasks.filter(t => t.status === "completed").length / tasks.length) * 100) : 0;

  // Calculate weekly progress
  const weeklyTasks = tasks?.filter(task => {
    const taskDate = new Date(task.dueDate);
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return taskDate >= weekAgo && taskDate <= now;
  }) || [];

  const weeklyCompletionRate = weeklyTasks.length ? 
    Math.round((weeklyTasks.filter(t => t.status === "completed").length / weeklyTasks.length) * 100) : 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-shrink-0 p-4 sm:p-6 lg:p-8 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Progress</h2>
        <p className="text-gray-600 mt-1">Track your academic progress and achievements</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* XP and Level Progress */}
        <Card>
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Award className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold text-gray-900">Level Progress</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-primary mb-2">Level {user?.level || 1}</div>
              <p className="text-gray-600">Scholar</p>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">XP Progress</span>
                <span className="text-primary font-medium">
                  {user?.xp || 0} / {xpProgress.next}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className="bg-gradient-to-r from-primary to-secondary h-3 rounded-full transition-all duration-300" 
                  style={{ width: `${xpProgress.progress}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 text-center">
                {Math.round(1000 - (user?.xp || 0) % 1000)} XP until next level
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{user?.xp || 0}</div>
                <p className="text-sm text-gray-600">Total XP</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{user?.studyStreak || 0}</div>
                <p className="text-sm text-gray-600">Day Streak</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Overall Statistics */}
        <Card>
          <CardHeader>
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-5 w-5 text-accent" />
              <h3 className="text-lg font-semibold text-gray-900">Statistics</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{stats?.completedTasks || 0}</div>
                <p className="text-sm text-green-800">Completed Tasks</p>
              </div>
              <div className="text-center p-4 bg-yellow-50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-600">{stats?.pendingTasks || 0}</div>
                <p className="text-sm text-yellow-800">Pending Tasks</p>
              </div>
            </div>
            
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Overall Completion Rate</span>
                  <span className="font-medium">{completionRate}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-accent h-2 rounded-full transition-all duration-300" 
                    style={{ width: `${completionRate}%` }}
                  />
                </div>
              </div>
              
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">This Week's Progress</span>
                  <span className="font-medium">{weeklyCompletionRate}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full transition-all duration-300" 
                    style={{ width: `${weeklyCompletionRate}%` }}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Course Progress */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Target className="h-5 w-5 text-secondary" />
              <h3 className="text-lg font-semibold text-gray-900">Course Progress</h3>
            </div>
          </CardHeader>
          <CardContent>
            {courses?.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No courses found. Add some courses to track your progress!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {courses?.map((course) => {
                  const progressPercentage = course.totalAssignments > 0 
                    ? Math.round((course.completedAssignments / course.totalAssignments) * 100)
                    : 0;

                  return (
                    <div key={course.id} className="p-4 border rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h4 className="font-semibold text-gray-900">{course.name}</h4>
                          <p className="text-sm text-gray-600">{course.code}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-2xl font-bold text-primary">{progressPercentage}%</span>
                        </div>
                      </div>
                      
                      <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                        <div 
                          className="h-2 rounded-full transition-all duration-300"
                          style={{ 
                            width: `${progressPercentage}%`,
                            backgroundColor: course.color
                          }}
                        />
                      </div>
                      
                      <p className="text-xs text-gray-500">
                        {course.completedAssignments} of {course.totalAssignments} assignments completed
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      </div>
    </div>
  );
}
