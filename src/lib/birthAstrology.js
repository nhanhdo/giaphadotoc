import { canChiYear, lunarToSolar, parseISO, solarToLunar } from '../shared/lunar.js';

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
  return { solar, lunar, zodiac, symbol, canChi: canChiYear(lunar.year), napAm: NAP_AM[Math.floor(((lunar.year - 4) % 60) / 2)] };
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
