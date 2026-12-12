import assert from 'node:assert/strict';
import { test } from 'node:test';
import { birthHourBranch, calculateBirthAstrology, calculateChartPeriods, calculateFolkYear, calculatePrincipalChart, canChooseLeapMonth, memberBirthInput } from '../src/lib/birthAstrology.js';

test('Can Chi uses the Vietnamese lunar year on both sides of Tết', () => {
  const before = calculateBirthAstrology({ calendar: 'solar', day: 9, month: 2, year: 2024 });
  const after = calculateBirthAstrology({ calendar: 'solar', day: 10, month: 2, year: 2024 });
  assert.deepEqual([before.lunar.year, before.canChi, before.zodiac, before.napAm], [2023, 'Quý Mão', 'Mèo', 'Kim Bạc Kim']);
  assert.deepEqual([after.lunar.year, after.canChi, after.zodiac, after.napAm], [2024, 'Giáp Thìn', 'Rồng', 'Phú Đăng Hỏa']);
});

test('a leap month is distinguished from its regular month and round-trips', () => {
  const lunar = { calendar: 'lunar', day: 1, month: 2, year: 2023, leap: true };
  assert.equal(canChooseLeapMonth(2, 2023), true);
  assert.equal(canChooseLeapMonth(2, 2024), false);
  assert.deepEqual(calculateBirthAstrology(lunar).solar, { day: 22, month: 3, year: 2023 });
  assert.notDeepEqual(calculateBirthAstrology({ ...lunar, leap: false }).solar, calculateBirthAstrology(lunar).solar);
  assert.ok(calculateBirthAstrology({ ...lunar, year: 2024 }).error);
  assert.ok(calculateBirthAstrology({ ...lunar, day: 30 }).error);
});

test('year-only records are prefilled without guessing Can Chi', () => {
  const input = memberBirthInput({ birthYear: 2024 });
  assert.deepEqual(input, { calendar: 'solar', day: '', month: '', year: 2024, leap: false });
  assert.ok(calculateBirthAstrology(input).error);
});

test('a complete lunar profile can be used without time and invalid dates fail', () => {
  const profile = memberBirthInput({ birthLunarDay: 1, birthLunarMonth: 6, birthLunarYear: 2025, birthLunarLeap: true });
  assert.deepEqual(calculateBirthAstrology(profile).solar, { day: 25, month: 7, year: 2025 });
  assert.ok(calculateBirthAstrology({ calendar: 'solar', day: 30, month: 2, year: 2024 }).error);
});

test('month and day Can Chi follow the Vietnamese lunar calendar', () => {
  const firstDay = calculateBirthAstrology({ calendar: 'solar', day: 10, month: 2, year: 2024 });
  assert.equal(firstDay.monthCanChi, 'Bính Dần');
  assert.equal(firstDay.dayCanChi, 'Giáp Thìn');
  assert.equal(firstDay.weekday, 'Thứ Bảy');
  assert.equal(firstDay.element, 'Hỏa');
  assert.equal(firstDay.napAmMeaning, 'lửa đèn');

  const month = { calendar: 'lunar', day: 1, month: 2, year: 2023 };
  assert.equal(calculateBirthAstrology(month).monthCanChi, calculateBirthAstrology({ ...month, leap: true }).monthCanChi);
});

test('hour branches change on odd hours and Tý crosses midnight', () => {
  const ty = { name: 'Tý', start: '23:00', end: '01:00' };
  assert.deepEqual(birthHourBranch('23:00'), ty);
  assert.deepEqual(birthHourBranch('00:59'), ty);
  assert.deepEqual(birthHourBranch('01:00'), { name: 'Sửu', start: '01:00', end: '03:00' });
  assert.equal(birthHourBranch('22:59').name, 'Hợi');
  assert.equal(birthHourBranch('24:00'), null);
});

test('twelve palaces and fourteen major stars match a lasotuvi reference chart', () => {
  const lunar = { day: 9, month: 8, year: 1984, leap: false };
  const hour = birthHourBranch('20:00');
  const chart = calculatePrincipalChart(lunar, hour);
  assert.deepEqual([chart.menh, chart.than, chart.cuc], ['Hợi', 'Mùi', 'Hỏa lục cục']);
  assert.equal(chart.palaces.length, 12);
  assert.equal(chart.palaces.flatMap(({ stars }) => stars).length, 14);
  assert.deepEqual(chart.palaces.find(({ branch }) => branch === 'Tý').stars, ['Tử Vi']);
  assert.deepEqual(chart.palaces.find(({ branch }) => branch === 'Thìn').stars, ['Liêm Trinh', 'Thiên Phủ']);
  assert.equal(calculatePrincipalChart(lunar, null), null);
  assert.equal(calculatePrincipalChart({ ...lunar, leap: true }, hour), null);
});

test('major periods start at the cục age and reverse direction by sex and year polarity', () => {
  const chart = calculatePrincipalChart({ day: 9, month: 8, year: 1984 }, birthHourBranch('20:00'));
  assert.equal(calculateChartPeriods(chart, 1984, 5, 'male').major, null);
  assert.equal(calculateChartPeriods(chart, 1984, 15, 'male').major.palace.branch, 'Hợi');
  for (const [year, gender, branch] of [[1984, 'male', 'Tý'], [1984, 'female', 'Tuất'], [1985, 'male', 'Tuất'], [1985, 'female', 'Tý']]) {
    const { major } = calculateChartPeriods(chart, year, 16, gender);
    assert.deepEqual([major.from, major.to, major.palace.branch], [16, 25, branch]);
  }
});

test('minor periods start by birth branch group with opposite yearly directions', () => {
  const chart = calculatePrincipalChart({ day: 9, month: 8, year: 1984 }, birthHourBranch('20:00'));
  for (const [year, start, male, female] of [[1984, 'Tuất', 'Hợi', 'Dậu'], [1985, 'Mùi', 'Thân', 'Ngọ'], [1986, 'Thìn', 'Tỵ', 'Mão'], [1987, 'Sửu', 'Dần', 'Tý']]) {
    assert.equal(calculateChartPeriods(chart, year, 1, 'male').minor.branch, start);
    assert.equal(calculateChartPeriods(chart, year, 2, 'male').minor.branch, male);
    assert.equal(calculateChartPeriods(chart, year, 2, 'female').minor.branch, female);
  }
  assert.equal(calculateChartPeriods(chart, 1984, 1, ''), null);
});

test('Tam Tai follows the four birth-branch groups and three yearly positions', () => {
  for (const [birthYear, startYear] of [[1996, 2022], [1997, 2031], [1998, 2028], [1999, 2025]]) {
    assert.equal(calculateFolkYear(birthYear, startYear - 1).tamTai, null);
    assert.deepEqual([0, 1, 2].map((offset) => calculateFolkYear(birthYear, startYear + offset).tamTai), [1, 2, 3]);
    assert.equal(calculateFolkYear(birthYear, startYear + 3).tamTai, null);
  }
});

test('Kim Lâu and Hoang Ốc use age mụ in the selected lunar year', () => {
  const age37 = calculateFolkYear(1990, 2026);
  assert.equal(age37.age, 37);
  assert.equal(age37.kimLau, 'Kim Lâu Thân');
  assert.equal(age37.hoangOc, 'Tứ Tấn Tài');
  assert.equal(age37.hoangOcCaution, false);
  assert.deepEqual(age37.lunarNewYear, { day: 17, month: 2, year: 2026 });
  assert.equal(calculateFolkYear(1994, 2026).hoangOc, 'Lục Hoang Ốc');
  assert.equal(calculateFolkYear(2018, 2026).hoangOc, null);
  assert.equal(calculateFolkYear(2027, 2026), null);
});
