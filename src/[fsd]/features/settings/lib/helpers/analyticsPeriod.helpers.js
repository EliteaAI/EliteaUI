import { differenceInCalendarDays, eachDayOfInterval, format, subDays } from 'date-fns';

export const rangeDays = ({ from, to }) => differenceInCalendarDays(to, from) + 1;

// The same number of days right before the range
export const previousRange = ({ from, to }) => {
  const days = rangeDays({ from, to });
  return { from: subDays(from, days), to: subDays(to, days) };
};

export const daysLabel = days => (days === 1 ? 'day' : `${days} days`);

export const shortDate = date => format(new Date(`${date}T00:00:00`), 'MMM d');

export const rangeLabel = ({ from, to }) =>
  rangeDays({ from, to }) === 1 ? format(to, 'MMM d') : `${format(from, 'MMM d')} – ${format(to, 'MMM d')}`;

// «on Nov 18» for one day, «in these 7 days» for more
export const emptyPeriod = ({ from, to }) =>
  rangeDays({ from, to }) === 1 ? `on ${format(to, 'MMM d')}` : `in these ${rangeDays({ from, to })} days`;

// Every day of a range as 'yyyy-MM-dd': the answers list only the days with events
export const datesOf = range =>
  eachDayOfInterval({ start: range.from, end: range.to }).map(day => format(day, 'yyyy-MM-dd'));
