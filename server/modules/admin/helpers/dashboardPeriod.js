const ApiError = require('../../../utils/ApiError');

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const DAY = 86400000;
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

// UTC here is only a day counter. SQL applies local midnight in TIME_ZONE.
function dayNumber(date) {
  if (typeof date === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(date)) {
    const value = Date.parse(date);
    if (Number.isFinite(value) && dateLabel(value / DAY) === date) return value / DAY;
  }
  throw ApiError.badRequest('Ngày không hợp lệ. Dùng định dạng YYYY-MM-DD.');
}

const dateLabel = day => new Date(day * DAY).toISOString().slice(0, 10);

function dashboardPeriod(query, now = new Date()) {
  const today = calendar.format(now);
  const { days, from, to } = query;
  if (Object.keys(query).some(key => !['days', 'from', 'to'].includes(key))) {
    throw ApiError.badRequest('Chỉ hỗ trợ days hoặc cặp from, to.');
  }
  let start, end;
  if (from !== undefined || to !== undefined) {
    if (days !== undefined) throw ApiError.badRequest('Hãy chọn một kiểu lọc thời gian.');
    start = dayNumber(from);
    end = dayNumber(to);
    if (end < start || end > dayNumber(today) || end - start >= 366) {
      throw ApiError.badRequest('Khoảng ngày phải tăng dần, tối đa 366 ngày và không ở tương lai.');
    }
  } else {
    if (days !== undefined && !['7', '30', '90'].includes(days)) {
      throw ApiError.badRequest('days phải là 7, 30 hoặc 90.');
    }
    end = dayNumber(today);
    start = end - Number(days ?? 30) + 1;
  }
  const length = end - start + 1;
  return {
    timezone: TIME_ZONE, days: length, from: dateLabel(start), to: dateLabel(end),
    previous_from: dateLabel(start - length), previous_to: dateLabel(start - 1),
    includes_today: dateLabel(end) === today,
  };
}

const dates = period => {
  const start = dayNumber(period.from);
  return Array.from({ length: period.days }, (_, offset) => dateLabel(start + offset));
};

function compare(current, previous) {
  const change = current - previous;
  const change_percent = previous ? Math.round(change * 10000 / previous) / 100 : (current ? null : 0);
  return { current, previous, change, change_percent };
}

module.exports = { dashboardPeriod, dates, compare };
