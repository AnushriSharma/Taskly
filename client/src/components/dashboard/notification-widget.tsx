import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bell, BellOff, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import { Notification } from "@shared/schema";
import { formatDateTime } from "@/lib/utils";

interface NotificationSummary {
  total: number;
  unread: number;
  urgent: number;
  upcoming: Notification[];
}

export default function NotificationWidget() {
  const { data: summary, isLoading } = useQuery<NotificationSummary>({
    queryKey: ["/api/notifications/summary"],
  });

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'urgent_reminder':
        return <AlertTriangle className="h-4 w-4 text-red-600" />;
      case 'deadline_approaching':
        return <Clock className="h-4 w-4 text-orange-600" />;
      case 'reminder':
        return <Bell className="h-4 w-4 text-blue-600" />;
      case 'early_reminder':
        return <Clock className="h-4 w-4 text-green-600" />;
      default:
        return <Bell className="h-4 w-4 text-gray-600" />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'urgent_reminder':
        return 'bg-red-50 border-red-200';
      case 'deadline_approaching':
        return 'bg-orange-50 border-orange-200';
      case 'reminder':
        return 'bg-blue-50 border-blue-200';
      case 'early_reminder':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'urgent_reminder':
        return 'URGENT';
      case 'deadline_approaching':
        return 'DEADLINE';
      case 'reminder':
        return 'REMINDER';
      case 'early_reminder':
        return 'UPCOMING';
      default:
        return 'NOTICE';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse h-6 bg-gray-200 rounded w-48"></div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse h-16 bg-gray-100 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center space-x-2">
            <BellOff className="h-5 w-5 text-gray-400" />
            <h3 className="text-lg font-semibold text-gray-900">Smart Notifications</h3>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-sm">No notifications available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-gray-900">Smart Notifications</h3>
          </div>
          <div className="flex items-center space-x-2">
            {summary.urgent > 0 && (
              <Badge className="bg-red-100 text-red-800">
                {summary.urgent} urgent
              </Badge>
            )}
            {summary.unread > 0 && (
              <Badge className="bg-blue-100 text-blue-800">
                {summary.unread} unread
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {summary.upcoming.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <CheckCircle className="h-12 w-12 mx-auto mb-2 text-green-500" />
            <p className="text-sm">All caught up! No upcoming reminders.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {summary.upcoming.map((notification) => (
              <div
                key={notification.id}
                className={`p-3 rounded-lg border transition-all ${getNotificationColor(notification.type)}`}
              >
                <div className="flex items-start space-x-3">
                  {getNotificationIcon(notification.type)}
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <Badge className="text-xs">
                        {getTypeLabel(notification.type)}
                      </Badge>
                      <span className="text-xs text-gray-500">
                        {formatDateTime(notification.scheduledFor)}
                      </span>
                    </div>
                    
                    <h4 className="font-medium text-sm text-gray-900 mb-1">
                      {notification.title}
                    </h4>
                    
                    <p className="text-xs text-gray-600 line-clamp-2">
                      {notification.message}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>
              Next reminder: {summary.upcoming.length > 0 
                ? formatDateTime(summary.upcoming[0].scheduledFor)
                : 'None scheduled'
              }
            </span>
            <Button variant="ghost" size="sm" className="text-xs">
              View All ({summary.total})
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}