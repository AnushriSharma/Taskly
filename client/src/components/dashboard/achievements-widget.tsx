import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Achievement } from "@shared/schema";
import { Trophy, Flame } from "lucide-react";

export default function AchievementsWidget() {
  const { data: achievements, isLoading } = useQuery<Achievement[]>({
    queryKey: ["/api/achievements"],
  });

  const getAchievementIcon = (type: string) => {
    switch (type) {
      case "streak_master":
        return <Flame className="text-white" size={16} />;
      default:
        return <Trophy className="text-white" size={16} />;
    }
  };

  const getAchievementColor = (type: string) => {
    switch (type) {
      case "week_warrior":
        return "from-yellow-400 to-yellow-600";
      case "streak_master":
        return "from-purple-400 to-purple-600";
      default:
        return "from-blue-400 to-blue-600";
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-32"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="animate-pulse h-16 bg-gray-100 rounded-lg"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get recent achievements (last 2)
  const recentAchievements = achievements?.slice(-2) || [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Recent Achievements</h3>
          <Button variant="ghost" size="sm">
            View All
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {recentAchievements.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              Complete tasks to unlock achievements!
            </p>
          ) : (
            recentAchievements.map((achievement) => (
              <div key={achievement.id} className="flex items-center space-x-3 p-3 bg-yellow-50 rounded-lg">
                <div className={`w-10 h-10 bg-gradient-to-br ${getAchievementColor(achievement.type)} rounded-lg flex items-center justify-center`}>
                  {getAchievementIcon(achievement.type)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{achievement.title}</p>
                  <p className="text-xs text-gray-500">{achievement.description}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
