import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import { Button, Field, Modal, inputCls } from './ui.jsx';
import {
  calculateBirthAstrology, canChooseLeapMonth, FIRST_BIRTH_YEAR, LAST_BIRTH_YEAR, formatBirthDate, memberBirthInput,
} from '../lib/birthAstrology.js';

export default function BirthAstrologyModal({ member, onClose }) {
  const formId = useId();
  return createPortal(
    <Modal title="Xem tử vi" icon={<Sparkles size={18} />} width="max-w-2xl" fullScreenOnMobile onClose={onClose}
      footer={<Button variant="gold" type="submit" form={formId}>Xem tổng quan</Button>}>
      <BirthAstrologyForm member={member} formId={formId} />
    </Modal>,
    document.body,
  );
}

export function BirthAstrologyForm({ member, formId }) {
  const headingRef = useRef(null);
  const [input, setInput] = useState(() => memberBirthInput(member ?? {}));
  const [unknownTime, setUnknownTime] = useState(true);
  const [birthTime, setBirthTime] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const leapAllowed = input.calendar === 'lunar' && canChooseLeapMonth(Number(input.month), Number(input.year));

  useEffect(() => {
    if (result) {
      headingRef.current?.scrollIntoView({ block: 'start' });
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [result]);

  function resetResult() {
    setError('');
    setResult(null);
  }

  function updateInput(key, value) {
    setInput((current) => ({ ...current, [key]: value, ...(key === 'year' || key === 'month' ? { leap: false } : {}) }));
    resetResult();
  }

  function switchCalendar(calendar) {
    if (calendar === input.calendar) return;
    const converted = calculateBirthAstrology(input);
    setInput(converted.error
      ? { ...input, calendar, leap: false }
      : { calendar, ...(calendar === 'lunar' ? converted.lunar : { ...converted.solar, leap: false }) });
    resetResult();
  }

  function showResult(event) {
    event.preventDefault();
    const overview = calculateBirthAstrology(input);
    if (overview.error) return setError(overview.error);
    if (!unknownTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime)) {
      return setError('Nhập giờ sinh hoặc chọn “Không rõ giờ sinh”.');
    }
    setError('');
    setResult({ ...overview, birthTime: unknownTime ? null : birthTime });
  }

  return (
    <>
      <form id={formId} onSubmit={showResult} noValidate className="space-y-4">
        <p className="text-sm text-muted">
          {member && <><strong className="text-ink">{member.fullName}</strong> · </>}Lịch Việt Nam (UTC+7).
          Thông tin chỉnh ở đây chỉ dùng trong lần xem này.
        </p>
        <Field label="Loại lịch">
          <select className={inputCls} value={input.calendar} onChange={(event) => switchCalendar(event.target.value)}>
            <option value="solar">Dương lịch</option><option value="lunar">Âm lịch</option>
          </select>
        </Field>
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="mb-2 text-sm font-semibold text-ink">Ngày sinh {input.calendar === 'lunar' ? 'âm lịch' : 'dương lịch'}</legend>
          {[
            ['day', 'Ngày', 1, 31, 2],
            ['month', 'Tháng', 1, 12, 2],
            ['year', 'Năm', FIRST_BIRTH_YEAR, LAST_BIRTH_YEAR, 4],
          ].map(([key, label, min, max, length]) => (
            <Field key={key} label={label}>
              <input className={`${inputCls} min-h-11`} inputMode="numeric" autoComplete="off" value={input[key] ?? ''}
                maxLength={length} placeholder={key === 'year' ? 'yyyy' : key === 'day' ? 'dd' : 'mm'}
                onChange={(event) => updateInput(key, event.target.value.replace(/\D/g, '').slice(0, length))}
                aria-required="true" aria-description={`Từ ${min} đến ${max}`} />
            </Field>
          ))}
        </fieldset>
        {input.calendar === 'lunar' && (leapAllowed || input.leap) && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={input.leap} onChange={(event) => updateInput('leap', event.target.checked)} /> Tháng nhuận
          </label>
        )}
        <fieldset className="rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Giờ sinh</legend>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={unknownTime} onChange={(event) => {
              setUnknownTime(event.target.checked);
              resetResult();
            }} /> Không rõ giờ sinh
          </label>
          {!unknownTime && (
            <Field label="Giờ sinh theo giờ Việt Nam">
              <input type="time" className={`${inputCls} min-h-11`} value={birthTime} onChange={(event) => {
                setBirthTime(event.target.value);
                resetResult();
              }} />
            </Field>
          )}
        </fieldset>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        {!formId && <Button variant="gold" className="min-h-11 w-full sm:w-auto" type="submit">Xem tổng quan</Button>}
      </form>
      {result && (
        <section className="mt-5 space-y-4">
          <div className="rounded-2xl border border-gold-300/60 bg-gold-100 p-4">
            <h3 ref={headingRef} tabIndex={-1} className="mb-3 font-serif text-lg font-bold text-gold-600">Tổng quan theo tuổi</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {[
                ['Can Chi', result.canChi], ['Con giáp', result.zodiac], ['Nạp âm', result.napAm],
                ['Ngày dương', formatBirthDate(result.solar)],
                ['Ngày âm', formatBirthDate(result.lunar, result.lunar.leap)],
                ['Giờ sinh', result.birthTime ?? 'Không rõ'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-1 font-bold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm">Trong dân gian, con giáp {result.zodiac} thường gợi đến {result.symbol}. Nạp âm {result.napAm} là tên gọi truyền thống gắn với năm sinh âm lịch.</p>
          </div>
          <p className="rounded-xl bg-paper px-3 py-2 text-sm text-muted">
            {result.birthTime ? 'Ứng dụng chưa có bộ tính lá số 12 cung đã được kiểm chứng.' : 'Lá số 12 cung cần giờ sinh và bộ tính đã được kiểm chứng. Hiện có thể xem tổng quan theo tuổi.'}
          </p>
          <p className="text-xs text-muted">Nội dung mang tính tham khảo theo quan niệm dân gian.</p>
        </section>
      )}
    </>
  );
}
