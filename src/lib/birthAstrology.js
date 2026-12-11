import { canChiDay, canChiYear, lunarToSolar, parseISO, solarToLunar, weekdayVN } from '../shared/lunar.js';

export const FIRST_BIRTH_YEAR = 1800;
export const LAST_BIRTH_YEAR = 2199;

const ZODIAC = [
  ['Chuột', 'sự nhanh nhẹn'], ['Trâu', 'sự bền bỉ'], ['Hổ', 'lòng can đảm'],
  ['Mèo', 'sự tinh tế'], ['Rồng', 'sức sống'], ['Rắn', 'sự thận trọng'],
  ['Ngựa', 'sự năng động'], ['Dê', 'sự ôn hòa'], ['Khỉ', 'sự linh hoạt'],
  ['Gà', 'sự chăm chỉ'], ['Chó', 'sự trung thành'], ['Lợn', 'sự rộng rãi'],
];

// Two successive years share a nạp âm, starting with Giáp Tý and Ất Sửu.
// Reference: https://tuvidausotoanthu.vn/toan-thu/hoc/luc-thap-hoa-giap
const NAP_AM = [
  'Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim',
  'Sơn Đầu Hỏa', 'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc',
  'Tuyền Trung Thủy', 'Ốc Thượng Thổ', 'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy',
  'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc', 'Bích Thượng Thổ', 'Kim Bạc Kim',
  'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim', 'Tang Đố Mộc',
  'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy',
];

const NAP_AM_MEANINGS = [
  'kim loại dưới biển', 'lửa trong lò', 'cây trong rừng lớn', 'đất ven đường', 'kim loại ở lưỡi kiếm',
  'lửa trên đỉnh núi', 'nước dưới khe', 'đất trên thành', 'kim loại như sáp trắng', 'cây dương liễu',
  'nước trong nguồn', 'đất trên mái nhà', 'lửa sấm sét', 'cây tùng bách', 'nước sông chảy dài',
  'kim loại trong cát', 'lửa dưới chân núi', 'cây trên đất bằng', 'đất trên vách', 'kim loại dát mỏng',
  'lửa đèn', 'nước từ trời', 'đất vùng đầm lớn', 'kim loại làm trang sức', 'cây dâu',
  'nước khe lớn', 'đất pha cát', 'lửa trên trời', 'cây lựu', 'nước biển lớn',
];

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

export function birthHourBranch(time) {
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const index = Math.floor((Number(time.slice(0, 2)) + 1) / 2) % 12;
  const start = (index * 2 + 23) % 24;
  const end = (start + 2) % 24;
  const fmt = (hour) => `${String(hour).padStart(2, '0')}:00`;
  return { name: CHI[index], start: fmt(start), end: fmt(end) };
}

const sameDate = (a, b) => a.day === b.day && a.month === b.month && a.year === b.year;
export const supportedYear = (year) => Number.isInteger(year) && year >= FIRST_BIRTH_YEAR && year <= LAST_BIRTH_YEAR;

function verifiedSolarDate(lunar) {
  const solar = lunarToSolar(lunar.day, lunar.month, lunar.year, lunar.leap);
  if (!solar) return null;
  const check = solarToLunar(solar.day, solar.month, solar.year);
  return sameDate(check, lunar) && check.leap === lunar.leap ? solar : null;
}

export function canChooseLeapMonth(month, year) {
  return Number.isInteger(month) && month >= 1 && month <= 12 && supportedYear(year)
    && Boolean(verifiedSolarDate({ day: 1, month, year, leap: true }));
}

export function calculateBirthAstrology({ calendar, day, month, year, leap = false }) {
  if (![day, month, year].every((value) => /^\d+$/.test(String(value)))) {
    return { error: 'Nhập đủ ngày, tháng và năm sinh.' };
  }
  const date = { day: Number(day), month: Number(month), year: Number(year) };
  if (!supportedYear(date.year)) {
    return { error: `Công cụ hỗ trợ năm sinh từ ${FIRST_BIRTH_YEAR} đến ${LAST_BIRTH_YEAR}.` };
  }
  const isLunar = calendar === 'lunar';
  const invalid = { error: `Ngày sinh ${isLunar ? 'âm lịch' : 'dương lịch'} không hợp lệ.` };
  if (date.month < 1 || date.month > 12 || date.day < 1 || date.day > (isLunar ? 30 : 31)) return invalid;

  let solar, lunar;
  if (isLunar) {
    lunar = { ...date, leap };
    solar = verifiedSolarDate(lunar);
    if (!solar) return invalid;
  } else {
    const check = new Date(Date.UTC(date.year, date.month - 1, date.day));
    if (!sameDate(date, { day: check.getUTCDate(), month: check.getUTCMonth() + 1, year: check.getUTCFullYear() })) return invalid;
    solar = date;
    lunar = solarToLunar(date.day, date.month, date.year);
  }
  const [zodiac, symbol] = ZODIAC[(lunar.year - 4) % 12];
  const napAmIndex = Math.floor(((lunar.year - 4) % 60) / 2);
  const napAm = NAP_AM[napAmIndex];
  // Monthly Can Chi follows the numbered Vietnamese lunar month, including its leap repetition.
  const monthCan = CAN[(lunar.year * 12 + lunar.month + 3) % 10];
  const monthChi = CHI[(lunar.month + 1) % 12];
  return {
    solar, lunar, zodiac, symbol, canChi: canChiYear(lunar.year), napAm,
    element: napAm.split(' ').at(-1), napAmMeaning: NAP_AM_MEANINGS[napAmIndex],
    monthCanChi: `${monthCan} ${monthChi}`,
    dayCanChi: canChiDay(solar.day, solar.month, solar.year),
    weekday: weekdayVN(solar),
  };
}

export function memberBirthInput(member) {
  if (member.birthDate) {
    return { calendar: 'solar', ...parseISO(member.birthDate), leap: false };
  }
  if (member.birthLunarDay && member.birthLunarMonth && member.birthLunarYear) {
    return {
      calendar: 'lunar', day: member.birthLunarDay, month: member.birthLunarMonth,
      year: member.birthLunarYear, leap: Boolean(member.birthLunarLeap),
    };
  }
  if (member.birthLunarDay || member.birthLunarMonth || member.birthLunarYear) {
    return {
      calendar: 'lunar', day: member.birthLunarDay ?? '', month: member.birthLunarMonth ?? '',
      year: member.birthLunarYear ?? '', leap: Boolean(member.birthLunarLeap),
    };
  }
  return { calendar: 'solar', day: '', month: '', year: member.birthYear ?? '', leap: false };
}

export const formatBirthDate = ({ day, month, year }, leap = false) =>
  `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}${leap ? ' (tháng nhuận)' : ''}`;
