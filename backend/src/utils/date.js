// Tính đầu ngày / cuối ngày theo giờ Việt Nam (Asia/Ho_Chi_Minh = UTC+7, không có giờ mùa hè),
// không phụ thuộc múi giờ của máy chủ.
const { toDate } = require('./validators');

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

// Thời điểm 00:00:00.000 giờ VN của ngày chứa input.
// Chuỗi "YYYY-MM-DD" được hiểu là ngày theo giờ VN; Date, số (ms) hay chuỗi khác là một thời điểm.
// Không truyền gì thì lấy ngày hôm nay.
function startOfDayVN(input) {
  if (typeof input === 'string') {
    const m = YMD.exec(input.trim());
    if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - VN_OFFSET_MS);
  }
  let ms;
  if (input === undefined || input === null || input === '') ms = Date.now();
  else if (input instanceof Date) ms = input.getTime();
  else ms = toDate(input).getTime();
  const vnDayStart = Math.floor((ms + VN_OFFSET_MS) / DAY_MS) * DAY_MS;
  return new Date(vnDayStart - VN_OFFSET_MS);
}

// Thời điểm 23:59:59.999 giờ VN của ngày chứa input
function endOfDayVN(input) {
  return new Date(startOfDayVN(input).getTime() + DAY_MS - 1);
}

module.exports = { startOfDayVN, endOfDayVN, VN_OFFSET_MS, DAY_MS };
