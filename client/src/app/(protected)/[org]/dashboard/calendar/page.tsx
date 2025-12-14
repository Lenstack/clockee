import {
  CalendarEvent,
  Calendar as CustomCalendar,
} from "@/components/calendar/calendar";

export default function CalendarPage() {
  // Sample events for demonstration
  const sampleEvents: CalendarEvent[] = [
    {
      id: "1",
      title: "Team Meeting",
      start: new Date(2025, 11, 14, 10, 0),
      end: new Date(2025, 11, 14, 11, 0),
      color: "#3b82f6",
    },
    {
      id: "2",
      title: "Lunch Break",
      start: new Date(2025, 11, 14, 12, 0),
      end: new Date(2025, 11, 14, 13, 0),
      color: "#10b981",
    },
    {
      id: "3",
      title: "Client Call",
      start: new Date(2025, 11, 14, 14, 30),
      end: new Date(2025, 11, 14, 15, 30),
      color: "#f59e0b",
    },
    {
      id: "4",
      title: "Project Review",
      start: new Date(2025, 11, 15, 15, 0),
      end: new Date(2025, 11, 15, 16, 30),
      color: "#8b5cf6",
    },
    {
      id: "5",
      title: "Workshop",
      start: new Date(2025, 11, 16, 9, 0),
      end: new Date(2025, 11, 16, 12, 0),
      color: "#ec4899",
    },
  ];
  return (
    <div className="space-y-8">
      <CustomCalendar events={sampleEvents} />
    </div>
  );
}
