import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Achievement } from "@shared/schema";
import { Trophy, Star, Flame, Award, Target, Calendar, CheckCircle, Zap } from "lucide-react";

// Define available achievements
const availableAchievements = [
  {
    id: "first_task",
    type: "first_task",
    title: "Getting Started",
    description: "Complete your first task",
    icon: "fas fa-play",
    xpAwarded: 25,
    color: "from-blue-400 to-blue-600",
  },
  {
    id: "week_warrior",
    type: "week_warrior", 
    title: "Week Warrior",
    description: "Complete 5 tasks in one week",
    icon: "fas fa-trophy",
    xpAwarded: 100,
    color: "from-yellow-400 to-yellow-600",
  },
  {
    id: "streak_master",
    type: "streak_master",
    title: "Streak Master", 
    description: "Maintain a 7-day study streak",
    icon: "fas fa-fire",
    xpAwarded: 75,
    color: "from-purple-400 to-purple-600",
  },
  {
    id: "early_bird",
    type: "early_bird",
    title: "Early Bird",
    description: "Submit 3 tasks before their due date",
    icon: "fas fa-clock",
    xpAwarded: 50,
    color: "from-green-400 to-green-600",
  },
  {
    id: "perfectionist",
    type: "perfectionist",
    title: "Perfectionist",
    description: "Complete all tasks for a course",
    icon: "fas fa-star",
    xpAwarded: 150,
    color: "from-pink-400 to-pink-600",
  },
  {
    id: "level_up",
    type: "level_up",
    title: "Level Up",
    description: "Reach a new level",
    icon: "fas fa-arrow-up",
    xpAwarded: 50,
    color: "from-indigo-400 to-indigo-600",
  },
];

export default function Achievements() {
  const { data: userAchievements, isLoading } = useQuery<Achievement[]>({
    queryKey: ["/api/achievements"],
  });

  const getAchievementIcon = (type: string) => {
    switch (type) {
      case "first_task":
        return <CheckCircle className="text-white" size={20} />;
      case "week_warrior":
        return <Trophy className="text-white" size={20} />;
      case "streak_master":
        return <Flame className="text-white" size={20} />;
      case "early_bird":
        return <Calendar className="text-white" size={20} />;
      case "perfectionist":
        return <Star className="text-white" size={20} />;
      case "level_up":
        return <Zap className="text-white" size={20} />;
      default:
        return <Award className="text-white" size={20} />;
    }
  };

  const unlockedAchievements = userAchievements?.map(ua => ua.type) || [];

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-100 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-shrink-0 p-4 sm:p-6 lg:p-8 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">Achievements</h2>
        <p className="text-gray-600 mt-1">
          Unlock achievements by completing tasks and reaching milestones
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-8">
        {/* Achievement Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-3xl font-bold text-primary mb-2">
              {unlockedAchievements.length}
            </div>
            <p className="text-gray-600">Achievements Unlocked</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-3xl font-bold text-secondary mb-2">
              {userAchievements?.reduce((sum, a) => sum + a.xpAwarded, 0) || 0}
            </div>
            <p className="text-gray-600">XP from Achievements</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6 text-center">
            <div className="text-3xl font-bold text-accent mb-2">
              {Math.round((unlockedAchievements.length / availableAchievements.length) * 100)}%
            </div>
            <p className="text-gray-600">Collection Progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {availableAchievements.map((achievement) => {
          const isUnlocked = unlockedAchievements.includes(achievement.type);
          const userAchievement = userAchievements?.find(ua => ua.type === achievement.type);
          
          return (
            <Card 
              key={achievement.id} 
              className={`transition-all ${isUnlocked ? 'ring-2 ring-yellow-300 shadow-lg' : 'opacity-75'}`}
            >
              <CardContent className="p-6">
                <div className="flex items-start space-x-4">
                  <div className={`w-12 h-12 bg-gradient-to-br ${achievement.color} rounded-lg flex items-center justify-center ${!isUnlocked && 'grayscale'}`}>
                    {getAchievementIcon(achievement.type)}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <h3 className="font-semibold text-gray-900">{achievement.title}</h3>
                      {isUnlocked && (
                        <Badge className="bg-yellow-100 text-yellow-800">
                          Unlocked!
                        </Badge>
                      )}
                    </div>
                    
                    <p className="text-sm text-gray-600 mb-3">
                      {achievement.description}
                    </p>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-primary">
                        +{achievement.xpAwarded} XP
                      </span>
                      
                      {userAchievement && (
                        <span className="text-xs text-gray-500">
                          {new Date(userAchievement.unlockedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Achievements */}
      {userAchievements && userAchievements.length > 0 && (
        <Card className="mt-8">
          <CardHeader>
            <h3 className="text-lg font-semibold text-gray-900">Recent Achievements</h3>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {userAchievements
                .sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime())
                .slice(0, 5)
                .map((achievement) => {
                  const achievementConfig = availableAchievements.find(a => a.type === achievement.type);
                  return (
                    <div key={achievement.id} className="flex items-center space-x-3 p-3 bg-yellow-50 rounded-lg">
                      <div className={`w-10 h-10 bg-gradient-to-br ${achievementConfig?.color || 'from-gray-400 to-gray-600'} rounded-lg flex items-center justify-center`}>
                        {getAchievementIcon(achievement.type)}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">{achievement.title}</p>
                        <p className="text-sm text-gray-600">{achievement.description}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-primary">+{achievement.xpAwarded} XP</p>
                        <p className="text-xs text-gray-500">
                          {new Date(achievement.unlockedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  );
}
