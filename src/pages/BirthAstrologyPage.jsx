import { useEffect, useId, useState } from 'react';
import { useApp } from '../context.js';
import { BirthAstrologyForm } from '../components/BirthAstrologyModal.jsx';
import SearchBox from '../components/SearchBox.jsx';
import { Button, ErrorBox } from '../components/ui.jsx';

export default function BirthAstrologyPage() {
  const { index, memberDetails } = useApp();
  const searchId = useId();
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const active = result && result.selected === selected && result.cache === memberDetails ? result : null;

  useEffect(() => {
    if (!selected) return;
    let mounted = true;
    memberDetails.load(selected.id).then(
      (member) => { if (mounted) setResult({ selected, cache: memberDetails, member }); },
      (error) => { if (mounted) setResult({ selected, cache: memberDetails, error }); },
    );
    return () => { mounted = false; };
  }, [selected, memberDetails]);

  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-6">
      <div className="mb-4 space-y-2 border-b border-line pb-4">
        {selected ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{selected.fullName}</p>
            <Button variant="secondary" onClick={() => setSelected(null)}>Bỏ chọn thành viên</Button>
          </div>
        ) : index ? (
          <>
            <label htmlFor={searchId} className="block text-sm font-semibold">Điền từ hồ sơ thành viên (không bắt buộc)</label>
            <SearchBox id={searchId} index={index} onPick={setSelected} placeholder="Tìm người trong họ…" inlineResults />
          </>
        ) : null}
      </div>
      {selected && !active && <p role="status" className="text-sm text-muted">Đang lấy ngày sinh từ hồ sơ…</p>}
      {active?.error && <div role="alert"><ErrorBox error={active.error} /></div>}
      {(!selected || active?.member) && (
        <BirthAstrologyForm key={selected?.id ?? 'manual'} member={active?.member} />
      )}
    </section>
  );
}
