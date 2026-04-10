import {
  type CalendarEvent,
  Calendar as CustomCalendar,
} from "@/components/calendar/calendar";

export const CalendarPage = () => {
  // Sample events for demonstration
  const sampleEvents: CalendarEvent[] = [
    {
      id: "1",
      title: "Daily Standup",
      start: new Date(2025, 11, 14, 9, 0),
      end: new Date(2025, 11, 14, 9, 30),
      color: "#3b82f6",
      teamMember: "Mike Johnson",
    },
    {
      id: "2",
      title: "Sprint Planning",
      start: new Date(2025, 11, 14, 10, 30),
      end: new Date(2025, 11, 14, 12, 0),
      color: "#8b5cf6",
      teamMember: "Leonardo Ospina",
    },
    {
      id: "3",
      title: "Lunch Break",
      start: new Date(2025, 11, 14, 12, 30),
      end: new Date(2025, 11, 14, 13, 30),
      color: "#10b981",
      teamMember: "Sarah Lee",
    },
    {
      id: "4",
      title: "Client Sync",
      start: new Date(2025, 11, 14, 15, 0),
      end: new Date(2025, 11, 14, 16, 0),
      color: "#f59e0b",
      teamMember: "Leonardo Ospina",
    },
    {
      id: "5",
      title: "Code Review",
      start: new Date(2025, 11, 15, 9, 30),
      end: new Date(2025, 11, 15, 10, 30),
      color: "#3b82f6",
      teamMember: "Mike Johnson",
    },
    {
      id: "6",
      title: "Design Review",
      start: new Date(2025, 11, 15, 11, 0),
      end: new Date(2025, 11, 15, 12, 30),
      color: "#ec4899",
      teamMember: "Sarah Lee",
    },
    {
      id: "7",
      title: "Team Lunch",
      start: new Date(2025, 11, 15, 13, 0),
      end: new Date(2025, 11, 15, 14, 0),
      color: "#10b981",
      teamMember: "Leonardo Ospina",
    },
    {
      id: "8",
      title: "Project Review",
      start: new Date(2025, 11, 15, 15, 30),
      end: new Date(2025, 11, 15, 17, 0),
      color: "#8b5cf6",
      teamMember: "Mike Johnson",
    },
    {
      id: "9",
      title: "Workshop",
      start: new Date(2025, 11, 16, 9, 0),
      end: new Date(2025, 11, 16, 11, 30),
      color: "#ec4899",
      teamMember: "Leonardo Ospina",
    },
    {
      id: "10",
      title: "Retrospective",
      start: new Date(2025, 11, 16, 14, 0),
      end: new Date(2025, 11, 16, 15, 0),
      color: "#f59e0b",
      teamMember: "Sarah Lee",
    },
  ];

  return (
    <div className="space-y-8">
      <CustomCalendar events={sampleEvents} />
    </div>
  );
};
