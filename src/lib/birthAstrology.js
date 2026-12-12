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

const PALACES = [
  ['Mệnh', 'Chủ đề về bản thân và cách thể hiện mình.'],
  ['Phụ Mẫu', 'Chủ đề về cha mẹ và người nuôi dưỡng.'],
  ['Phúc Đức', 'Chủ đề về dòng họ và nền nếp gia đình.'],
  ['Điền Trạch', 'Chủ đề về nhà cửa và nơi ở.'],
  ['Quan Lộc', 'Chủ đề về công việc và vai trò xã hội.'],
  ['Nô Bộc', 'Chủ đề về bạn bè, đồng nghiệp và người cộng tác.'],
  ['Thiên Di', 'Chủ đề về môi trường bên ngoài và việc đi xa.'],
  ['Tật Ách', 'Chủ đề về thể trạng trong cách luận cổ truyền.'],
  ['Tài Bạch', 'Chủ đề về tiền bạc và cách sử dụng nguồn lực.'],
  ['Tử Tức', 'Chủ đề về con cái và quan hệ với thế hệ sau.'],
  ['Phu Thê', 'Chủ đề về hôn nhân và đời sống đôi lứa.'],
  ['Huynh Đệ', 'Chủ đề về anh chị em trong gia đình.'],
];
const CUC = {
  Thủy: [2, 'Thủy nhị cục'], Mộc: [3, 'Mộc tam cục'], Kim: [4, 'Kim tứ cục'],
  Thổ: [5, 'Thổ ngũ cục'], Hỏa: [6, 'Hỏa lục cục'],
};
const TU_VI_STARS = [
  [0, 'Tử Vi'], [-1, 'Thiên Cơ'], [-3, 'Thái Dương'], [-4, 'Vũ Khúc'], [-5, 'Thiên Đồng'], [-8, 'Liêm Trinh'],
];
const THIEN_PHU_STARS = [
  [0, 'Thiên Phủ'], [1, 'Thái Âm'], [2, 'Tham Lang'], [3, 'Cự Môn'],
  [4, 'Thiên Tướng'], [5, 'Thiên Lương'], [6, 'Thất Sát'], [10, 'Phá Quân'],
];
const wrap12 = (value) => (value % 12 + 12) % 12;

// Chính tinh, Mệnh, Thân and Cục checked against https://github.com/doanguyen/lasotuvi.
// Leap-month placement is deliberately deferred until a convention is verified.
export function calculatePrincipalChart(lunar, hour) {
  const hourIndex = CHI.indexOf(hour?.name);
  if (!lunar || lunar.leap || hourIndex < 0) return null;

  const monthPosition = lunar.month + 1; // Tháng Giêng starts at Dần (index 2).
  const menh = wrap12(monthPosition - hourIndex);
  const than = wrap12(monthPosition + hourIndex);
  const yearStem = (lunar.year - 4) % 10;
  const menhStem = (2 * (yearStem + 1) + wrap12(menh - 2)) % 10;
  const stemSteps = (menhStem - menh) / 2;
  const cycle = menh + 12 * ((stemSteps % 5 + 5) % 5);
  const element = NAP_AM[Math.floor(cycle / 2)].split(' ').at(-1);
  const [cuc, cucName] = CUC[element];

  const quotient = Math.ceil(lunar.day / cuc);
  const padding = quotient * cuc - lunar.day;
  const tuVi = wrap12(quotient + 1 + (padding % 2 ? -padding : padding));
  const thienPhu = wrap12(4 - tuVi);
  const starsAt = Array.from({ length: 12 }, () => []);
  for (const [offset, name] of TU_VI_STARS) starsAt[wrap12(tuVi + offset)].push(name);
  for (const [offset, name] of THIEN_PHU_STARS) starsAt[wrap12(thienPhu + offset)].push(name);

  return {
    menh: CHI[menh], than: CHI[than], cuc: cucName, cucNumber: cuc,
    palaces: PALACES.map(([name, meaning], offset) => {
      const position = wrap12(menh + offset);
      return { name, meaning, branch: CHI[position], hasThan: position === than, stars: starsAt[position] };
    }),
  };
}

const MINOR_PERIOD_START = [10, 7, 4, 1]; // Indexed by birth branch modulo four.

export function calculateChartPeriods(chart, birthLunarYear, age, gender) {
  if (!chart || !Number.isInteger(age) || age < 1 || !['male', 'female'].includes(gender)) return null;
  const male = gender === 'male';
  const yangYear = birthLunarYear % 2 === 0;
  const majorDirection = male === yangYear ? 1 : -1;
  const minorDirection = male ? 1 : -1;
  const minorStart = MINOR_PERIOD_START[wrap12(birthLunarYear - 4) % 4];
  const minorBranch = CHI[wrap12(minorStart + (age - 1) * minorDirection)];
  const majorStep = Math.floor((age - chart.cucNumber) / 10);
  const majorStart = chart.cucNumber + majorStep * 10;

  return {
    major: majorStep >= 0 && majorStep < 12 ? {
      from: majorStart,
      to: majorStart + 9,
      palace: chart.palaces[wrap12(majorStep * majorDirection)],
    } : null,
    minor: chart.palaces.find((palace) => palace.branch === minorBranch),
  };
}

const TAM_TAI_START = [2, 11, 8, 5]; // Indexed by the birth branch modulo four.
const KIM_LAU = { 1: 'Kim Lâu Thân', 3: 'Kim Lâu Thê', 6: 'Kim Lâu Tử', 8: 'Kim Lâu Lục Súc' };
const HOANG_OC = ['Nhất Cát', 'Nhì Nghi', 'Tam Địa Sát', 'Tứ Tấn Tài', 'Ngũ Thọ Tử', 'Lục Hoang Ốc'];

export function calculateFolkYear(birthLunarYear, year) {
  if (!supportedYear(year) || !Number.isInteger(birthLunarYear) || year < birthLunarYear) return null;
  const age = year - birthLunarYear + 1;
  const birthBranch = wrap12(birthLunarYear - 4);
  const yearBranch = wrap12(year - 4);
  const start = TAM_TAI_START[birthBranch % 4];
  const tamTaiPosition = wrap12(yearBranch - start) + 1;
  const kimLauRemainder = age % 9;
  // Common house-building rule starts at age 10; the tens count cycles after 60.
  const hoangOcIndex = age >= 10 ? (Math.floor(age / 10) + age % 10 - 1) % 6 : null;
  return {
    age,
    canChi: canChiYear(year),
    lunarNewYear: lunarToSolar(1, 1, year),
    tamTai: tamTaiPosition <= 3 ? tamTaiPosition : null,
    tamTaiYears: [0, 1, 2].map((offset) => CHI[wrap12(start + offset)]),
    kimLau: KIM_LAU[kimLauRemainder] ?? null,
    kimLauRemainder,
    hoangOc: hoangOcIndex === null ? null : HOANG_OC[hoangOcIndex],
    hoangOcCaution: [2, 4, 5].includes(hoangOcIndex),
  };
}
