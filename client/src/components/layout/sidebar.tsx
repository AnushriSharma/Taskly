import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { User } from "@shared/schema";
import { useAuth } from "@/lib/auth";
import { calculateXpToNextLevel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { 
  Home, 
  Calendar, 
  ListTodo, 
  Upload, 
  TrendingUp, 
  Trophy, 
  Settings,
  Check,
  CalendarDays,
  LogOut
} from "lucide-react";
import { Notifications } from "@/components/ui/notifications";
import { useNotifications } from "@/hooks/use-notifications";

const navigation = [
  { name: "Dashboard", href: "/", icon: Home },
  { name: "Calendar & Planner", href: "/weekly-planner", icon: CalendarDays },
  { name: "Tasks", href: "/tasks", icon: ListTodo },
  { name: "Upload Syllabus", href: "/upload", icon: Upload },
  { name: "Progress", href: "/progress", icon: TrendingUp },
  { name: "Achievements", href: "/achievements", icon: Trophy },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { logout } = useAuth();
  const { notifications, markAsRead, markAllAsRead, deleteNotification } = useNotifications()

  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const xpProgress = user ? calculateXpToNextLevel(user.xp) : { current: 0, next: 1000, progress: 0 };

  const unreadCount = notifications.filter(n => !n.read).length

  // Debug logging
  console.log('All notifications:', notifications)
  console.log('Unread count:', unreadCount)

  return (
    <aside className="w-64 bg-white shadow-lg border-r border-gray-200 flex flex-col">
      {/* Logo Section */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-secondary rounded-lg flex items-center justify-center">
            <Check className="text-white text-lg" size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Taskly</h1>
            <p className="text-xs text-gray-500">Academic Task Manager</p>
          </div>
        </div>
      </div>

      {/* User Profile & Level */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center space-x-3 mb-4">
          <img 
            src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=100&h=100" 
            alt="User avatar" 
            className="w-12 h-12 rounded-full object-cover" 
          />
          <div>
            <p className="font-semibold text-gray-900">{user?.name || "Loading..."}</p>
            <p className="text-sm text-gray-500">Level {user?.level || 1} Scholar</p>
          </div>
        </div>

        {/* XP Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">XP Progress</span>
            <span className="text-primary font-medium">
              {user?.xp || 0} / {xpProgress.next}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-gradient-to-r from-primary to-secondary h-2 rounded-full transition-all duration-300" 
              style={{ width: `${xpProgress.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navigation.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;

          return (
            <Link 
              key={item.name} 
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                isActive 
                  ? "bg-primary text-white" 
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <Icon size={18} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Settings & Logout */}
      <div className="p-4 border-t border-gray-200 space-y-2">
        <Link 
          href="/settings"
          className="flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <Settings size={18} />
          <span>Settings</span>
        </Link>

        <Button
          variant="ghost"
          className="w-full justify-start px-4 py-3 text-gray-700 hover:bg-gray-100"
          onClick={logout}
        >
          <LogOut size={18} className="mr-3" />
          <span>Logout</span>
        </Button>
      </div>
    </aside>
  );
}