import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';
import { Button, Field, Modal, inputCls } from './ui.jsx';
import {
  birthHourBranch, calculateBirthAstrology, calculateChartPeriods, calculateFolkYear, calculatePrincipalChart, canChooseLeapMonth, FIRST_BIRTH_YEAR, LAST_BIRTH_YEAR, formatBirthDate, memberBirthInput,
} from '../lib/birthAstrology.js';
import { solarToLunar, todayVN } from '../shared/lunar.js';

export default function BirthAstrologyModal({ member, onClose }) {
  const formId = useId();
  return createPortal(
    <Modal title="Xem tử vi" icon={<Sparkles size={18} />} width="max-w-2xl" fullScreenOnMobile onClose={onClose}
      footer={<Button variant="gold" type="submit" form={formId}>Xem kết quả</Button>}>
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
    const hour = unknownTime ? null : birthHourBranch(birthTime);
    if (!unknownTime && !hour) {
      return setError('Nhập giờ sinh hoặc chọn “Không rõ giờ sinh”.');
    }
    setError('');
    setResult({ ...overview, hour, chart: calculatePrincipalChart(overview.lunar, hour), birthTime: unknownTime ? null : birthTime });
  }

  return (
    <>
      <form id={formId} onSubmit={showResult} noValidate className="space-y-4">
        <p className="text-sm text-muted">
          {member && <><strong className="text-ink">{member.fullName}</strong> · </>}Lịch Việt Nam (UTC+7).
          Thông tin chỉnh ở đây chỉ dùng trong lần xem này.
        </p>
        <div className={formId ? 'space-y-4' : 'grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-8'}>
          <div className="min-w-0 space-y-4">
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
          </div>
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
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        {!formId && <Button variant="gold" className="min-h-11 w-full sm:w-auto" type="submit">Xem kết quả</Button>}
      </form>
      {result && (
        <section className="mt-5 space-y-4">
          <div className="rounded-2xl border border-gold-300/60 bg-gold-100 p-4">
            <h3 ref={headingRef} tabIndex={-1} className="mb-3 font-serif text-lg font-bold text-gold-600">Tổng quan theo tuổi</h3>
            <ResultFacts facts={[
              ['Năm âm lịch', result.lunar.year], ['Can Chi năm sinh', result.canChi],
              ['Con giáp', result.zodiac], ['Nạp âm', result.napAm], ['Hành nạp âm', result.element],
            ]} />
          </div>

          <div className="rounded-2xl border border-line p-4">
            <h3 className="mb-3 font-serif text-base font-bold text-ink">Ngày giờ sinh</h3>
            <ResultFacts facts={[
              ['Ngày dương', formatBirthDate(result.solar)],
              ['Ngày âm', formatBirthDate(result.lunar, result.lunar.leap)],
              ['Thứ trong tuần', result.weekday],
              ['Can Chi tháng âm', result.monthCanChi], ['Can Chi ngày', result.dayCanChi],
              ['Giờ sinh (UTC+7)', result.birthTime ?? 'Không rõ'],
              ...(result.hour ? [['Giờ theo địa chi', `Giờ ${result.hour.name}`]] : []),
            ]} />
            {result.hour && <p className="mt-3 text-sm text-muted">Giờ {result.hour.name} tính từ {result.hour.start} đến trước {result.hour.end}{result.hour.name === 'Tý' ? ' sáng hôm sau' : ''}.</p>}
            {result.lunar.leap && <p className="mt-2 text-sm text-muted">Tháng nhuận giữ Can Chi của tháng thường cùng số.</p>}
            {result.lunar.year < result.solar.year && (
              <p className="mt-2 text-sm text-muted">Ngày này trước Tết âm lịch năm {result.solar.year}, nên Can Chi năm sinh vẫn thuộc năm âm lịch {result.lunar.year}.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line p-4">
            <h3 className="mb-2 font-serif text-base font-bold text-ink">Ý nghĩa theo dân gian</h3>
            <p className="text-sm leading-relaxed">Con giáp <strong>{result.zodiac}</strong> gợi đến {result.symbol}. Nạp âm <strong>{result.napAm}</strong> thuộc hành <strong>{result.element}</strong>, có hình tượng là {result.napAmMeaning}.</p>
            <p className="mt-2 text-sm text-muted">Hai năm Can Chi liên tiếp dùng chung một nạp âm trong vòng 60 năm.</p>
          </div>
          <FolkYearOutlook birthLunarYear={result.lunar.year} chart={result.chart} />
          {result.chart ? <PrincipalChart chart={result.chart} wide={!formId} /> : (
            <p className="rounded-xl bg-paper px-3 py-2 text-sm text-muted">
              {!result.hour ? 'Cần giờ sinh để lập lá số 12 cung.' : 'Chưa lập lá số cho tháng sinh nhuận vì các cách an cung theo tháng nhuận cần được đối chiếu thêm.'}
            </p>
          )}
          <details className="rounded-xl border border-line bg-paper p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Nguồn và quy ước tính</summary>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-muted [&_a]:underline">
              <li>Âm lịch Việt Nam (UTC+7) · <a href="https://www.informatik.uni-leipzig.de/~duc/amlich/" target="_blank" rel="noreferrer">Thuật toán của Hồ Ngọc Đức</a></li>
              <li>Can Chi và nạp âm · <a href="https://tuvidausotoanthu.vn/toan-thu/hoc/luc-thap-hoa-giap" target="_blank" rel="noreferrer">Bảng Lục thập hoa giáp</a></li>
              <li>Mệnh, Thân, Cục và 14 chính tinh · đối chiếu với <a href="https://github.com/doanguyen/lasotuvi" target="_blank" rel="noreferrer">lasotuvi</a></li>
              <li>Đại hạn · khởi ở cung Mệnh theo số Cục, mỗi cung 10 tuổi mụ. Tiểu hạn · khởi theo nhóm chi năm sinh, mỗi cung một tuổi mụ. <a href="https://www.vietnamvanhien.org/TuViAoBiBienChungHoc.pdf#page=151" target="_blank" rel="noreferrer">Tử Vi Áo Bí Biện Chứng Học</a></li>
              <li>Tam Tai, Kim Lâu và Hoang Ốc · <a href="https://huyenco.vn/kien-thuc/xem-ngay/tuoi-kim-lau-tam-tai-hoang-oc" target="_blank" rel="noreferrer">Cách tính theo tập tục</a></li>
            </ul>
          </details>
          <p className="text-xs text-muted">Nội dung mang tính tham khảo theo quan niệm dân gian.</p>
        </section>
      )}
    </>
  );
}

function ResultFacts({ facts }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 font-bold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PrincipalChart({ chart, wide }) {
  return (
    <section className="rounded-2xl border border-gold-300/60 bg-surface p-4">
      <h3 className="font-serif text-lg font-bold text-gold-600">Lá số 12 cung · Chính tinh</h3>
      <p className="mb-3 mt-1 text-sm text-muted">Mở từng cung để xem ý nghĩa và chính tinh. Lá số này gồm 14 chính tinh.</p>
      <ResultFacts facts={[
        ['Mệnh an tại', chart.menh], ['Thân an tại', chart.than], ['Ngũ hành Cục', chart.cuc],
      ]} />
      <div className={`mt-4 grid items-start gap-2 sm:grid-cols-2 ${wide ? 'lg:grid-cols-3' : ''}`}>
        {chart.palaces.map((palace) => (
          <details key={palace.name} className="rounded-xl border border-line bg-paper">
            <summary className="cursor-pointer px-3 py-2.5 text-sm">
              <strong>{palace.name}</strong> <span className="text-muted">· {palace.branch}</span>
              {palace.hasThan && <span className="ml-1.5 rounded-full bg-gold-100 px-1.5 py-0.5 text-xs font-semibold text-gold-600">An Thân</span>}
            </summary>
            <div className="space-y-2 px-3 pb-3 text-sm">
              <p className="text-muted">{palace.meaning}</p>
              <p className="font-semibold">{palace.stars.join(' · ') || 'Vô chính diệu · không có chính tinh tọa cung'}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function FolkYearOutlook({ birthLunarYear, chart }) {
  const [gender, setGender] = useState('');
  const [year, setYear] = useState(() => {
    const today = todayVN();
    return String(Math.max(birthLunarYear, solarToLunar(today.day, today.month, today.year).year));
  });
  const outlook = year.length === 4 ? calculateFolkYear(birthLunarYear, Number(year)) : null;
  const periods = outlook && calculateChartPeriods(chart, birthLunarYear, outlook.age, gender);
  const entries = outlook && [
    {
      name: 'Tam Tai',
      value: outlook.tamTai ? `Năm thứ ${outlook.tamTai}/3` : 'Ngoài chu kỳ Tam Tai',
      caution: Boolean(outlook.tamTai),
      context: `Nhóm tuổi này gặp Tam Tai vào năm ${outlook.tamTaiYears.join(', ')}.`,
      custom: 'Nếu gia đình có tục kiêng khởi công hoặc bắt đầu việc lớn trong năm Tam Tai, hãy bàn trước về thời điểm phù hợp.',
      advice: 'Trước khi đầu tư hoặc ký hợp đồng lớn, kiểm tra điều khoản, tính khoản dự phòng và chia công việc thành từng giai đoạn.',
    },
    {
      name: 'Kim Lâu',
      value: outlook.kimLau ?? 'Không gặp theo cách chia 9',
      caution: Boolean(outlook.kimLau),
      context: `Tuổi mụ chia 9 dư ${outlook.kimLauRemainder}.`,
      custom: 'Nếu hai bên coi trọng tục xem Kim Lâu, hãy thống nhất cách chọn ngày cưới trước khi đặt cọc.',
      advice: 'Khi chuẩn bị cưới, chốt ngân sách và xem kỹ điều khoản đổi ngày, hoàn cọc. Nếu đang tính xây nhà, rà lại chi phí và tiến độ trước khi ký hợp đồng.',
    },
    {
      name: 'Hoang Ốc',
      value: outlook.hoangOc ?? 'Chưa xét theo cách đếm từ 10 tuổi',
      caution: outlook.hoangOcCaution,
      context: 'Xét cung theo tuổi mụ, thường dùng khi xem tuổi làm nhà.',
      custom: 'Nếu gia đình có tục kiêng động thổ ở cung này, hãy bàn về thời điểm khởi công khi lịch còn linh hoạt.',
      advice: 'Trước khi xây, kiểm tra hồ sơ và giấy phép cần thiết, thống nhất biện pháp an toàn với nhà thầu và để riêng một khoản cho chi phí phát sinh.',
    },
  ];

  return (
    <section className="rounded-2xl border border-gold-300/60 bg-surface p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-gold-600">Vận hạn & kiêng kỵ theo năm</h3>
          <p className="mt-1 text-sm text-muted">Xem tập tục cưới hỏi, làm nhà và bắt đầu việc lớn.</p>
        </div>
        <Field label="Năm muốn xem" className="w-32 max-w-full">
          <input className={`${inputCls} min-h-11`} inputMode="numeric" maxLength={4} value={year}
            onChange={(event) => setYear(event.target.value.replace(/\D/g, '').slice(0, 4))} />
        </Field>
      </div>
      {outlook ? (
        <>
          <p className="mt-3 text-sm text-muted">
            <strong className="text-ink">{outlook.canChi} · {outlook.age} tuổi mụ</strong>
            {outlook.lunarNewYear && ` · tính từ Tết ${formatBirthDate(outlook.lunarNewYear)} dương lịch`}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {entries.map(({ name, value, caution, context, custom, advice }) => (
              <div key={name} className={`rounded-xl border border-line p-3 ${caution ? 'bg-gold-100/60' : 'bg-paper'}`}>
                <h4 className="text-sm font-semibold">{name}</h4>
                <p className="mt-1 text-sm font-bold text-accent-800">{value}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{context}</p>
                {caution && (
                  <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm leading-relaxed">
                    <p><strong>Theo tập tục</strong> · {custom}</p>
                    <p><strong>Việc nên làm</strong> · {advice}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          {chart && (
            <div className="mt-4 rounded-xl border border-line bg-paper p-3">
              <h4 className="font-bold text-ink">Đại hạn và tiểu hạn theo lá số</h4>
              <p className="my-2 text-sm text-muted">Giới tính dùng để xác định chiều an hạn và chỉ áp dụng cho lần xem này.</p>
              <Field label="Giới tính dùng để an hạn" className="max-w-xs">
                <select className={inputCls} value={gender} onChange={(event) => setGender(event.target.value)}>
                  <option value="">Chưa chọn</option>
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </Field>
              {periods && (
                <div className="mt-3">
                  <ResultFacts facts={[
                    ['Đại hạn · giai đoạn 10 năm', periods.major
                      ? `${periods.major.from}–${periods.major.to} tuổi mụ · ${periods.major.palace.name} (${periods.major.palace.branch})`
                      : 'Ngoài các giai đoạn được an trên lá số'],
                    ['Tiểu hạn · năm đang xem', `${periods.minor.name} (${periods.minor.branch})`],
                  ]} />
                  <p className="mt-2 text-xs text-muted">Các cung trên là vị trí theo quy tắc an hạn.</p>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">Kiêng kỵ tùy theo tập tục của từng gia đình. Khi quyết định việc lớn, hãy cân nhắc điều kiện thực tế.</p>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">Nhập năm từ {Math.max(FIRST_BIRTH_YEAR, birthLunarYear)} đến {LAST_BIRTH_YEAR}.</p>
      )}
    </section>
  );
}
