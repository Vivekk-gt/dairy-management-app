const BUSINESS_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const getBusinessDateParts = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  const businessDate = new Date(date.getTime() + BUSINESS_OFFSET_MS);
  return {
    year: businessDate.getUTCFullYear(),
    month: businessDate.getUTCMonth() + 1,
    day: businessDate.getUTCDate()
  };
};

const startOfBusinessDay = (value = new Date()) => {
  const { year, month, day } = getBusinessDateParts(value);
  return new Date(Date.UTC(year, month - 1, day) - BUSINESS_OFFSET_MS);
};

const endOfBusinessDay = (value = new Date()) => new Date(startOfBusinessDay(value).getTime() + DAY_MS - 1);

const startOfBusinessMonth = (year, month) => new Date(Date.UTC(year, month - 1, 1) - BUSINESS_OFFSET_MS);

const getBusinessMonthKey = (value) => {
  const { year, month } = getBusinessDateParts(value);
  return `${year}-${String(month).padStart(2, "0")}`;
};

module.exports = {
  getBusinessDateParts,
  startOfBusinessDay,
  endOfBusinessDay,
  startOfBusinessMonth,
  getBusinessMonthKey
};