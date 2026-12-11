import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateBirthAstrology, canChooseLeapMonth, memberBirthInput } from '../src/lib/birthAstrology.js';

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
