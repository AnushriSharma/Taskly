
import UnifiedCalendar from "@/components/calendar/unified-calendar";

export default function WeeklyPlannerPage() {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <UnifiedCalendar />
      </div>
    </div>
  );
}
