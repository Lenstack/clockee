export const Calendar = () => {
  return (
    <div className="calendar">
      <CalendarHeader />
      <CalendarBody />
      <CalendarFooter />
    </div>
  );
};

const CalendarHeader = () => {
  return <div className="p-4 border-b"></div>;
};

const CalendarBody = () => {
  return (
    <div className="grid grid-cols-7 p-4 border-b ">
      <CalendarItem />
      <CalendarItem />
      <CalendarItem />
      <CalendarItem />
      <CalendarItem />
      <CalendarItem />
      <CalendarItem />
    </div>
  );
};

const CalendarFooter = () => {
  return <div className="calendar-footer">Calendar Footer</div>;
};

const CalendarItem = () => {
  return <div className="p-2 border rounded">Calendar Item</div>;
};
