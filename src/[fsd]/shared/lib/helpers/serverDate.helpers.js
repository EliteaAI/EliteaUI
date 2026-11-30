const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

// The backend stores dates as UTC and may send them without a zone ("2026-11-23T06:51:01").
// Date reads such a string as local time, so a date without a zone is read as UTC here.
export const parseServerDate = value => {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const raw = String(value).trim();
  const isDateTime = raw.includes('T') || raw.includes(' ');
  const date = new Date(isDateTime && !HAS_ZONE.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const serverDateToMs = value => parseServerDate(value)?.getTime() ?? NaN;
