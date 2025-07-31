import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Star, Flame, Calendar, Trophy } from "lucide-react";

interface StatsData {
  todaysPendingTasks: number;
  weeklyPendingTasks: number;
  weeklyXP: number;
  studyStreak: number;
  dueToday: number;
}

export default function StatsCards() {
  const { data: stats, isLoading } = useQuery<StatsData>({
    queryKey: ["/api/stats"],
  });

  const cards = [
    {
      title: "Today's Pending",
      value: stats?.todaysPendingTasks || 0,
      icon: Clock,
      color: "text-warning",
      bgColor: "bg-warning/10",
      change: "Due today",
      changeLabel: "tasks remaining",
    },
    {
      title: "This Week's Pending",
      value: stats?.weeklyPendingTasks || 0,
      icon: Calendar,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
      change: "This week",
      changeLabel: "tasks pending",
    },
    {
      title: "Weekly XP",
      value: stats?.weeklyXP || 0,
      icon: Star,
      color: "text-secondary",
      bgColor: "bg-secondary/10",
      change: "+25%",
      changeLabel: "from last week",
    },
    {
      title: "Study Streak",
      value: stats?.studyStreak || 0,
      icon: Flame,
      color: "text-primary",
      bgColor: "bg-primary/10",
      change: "days",
      changeLabel: "Keep it up!",
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-16 bg-gray-200 rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <Card key={index} className="border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{card.title}</p>
                  <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                </div>
                <div className={`p-3 ${card.bgColor} rounded-lg`}>
                  <Icon className={`${card.color} text-xl`} size={20} />
                </div>
              </div>
              <div className="mt-4 flex items-center">
                <span className={`${card.color} text-sm font-medium`}>{card.change}</span>
                <span className="text-gray-500 text-sm ml-2">{card.changeLabel}</span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}