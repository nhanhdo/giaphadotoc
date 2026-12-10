import { useId, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronRight, GitCompare, Plus, Route, Users, X } from 'lucide-react';
import { REGIONS, REGION_LABELS, computeKinship, createKinshipGraph } from '@shared/kinship.js';
import { Button, Field, Modal, inputCls } from './ui.jsx';
import SearchBox from './SearchBox.jsx';
import { nodeIdFor } from '../lib/treeModel.js';
import { buildRelativeIndex, findRelatives, findRelativesBySteps, RELATIVE_GROUPS, RELATIVE_STEPS } from '../lib/relativeSearch.js';

/** Đại từ dùng khi nói chuyện: lấy từ đầu ("Bác họ" → "bác", "Em trai" → "em", "Ông chú" → "ông") */
const speech = (term) => term.split(' ')[0].toLowerCase();

function Slot({ label, person, index, onPick, onClear }) {
  const inputId = useId();
  return (
    <div className="flex-1 rounded-lg border border-stone-200 bg-stone-50 p-3">
      <label htmlFor={person ? undefined : inputId} className="mb-1.5 block text-xs font-bold text-neutral-ink-500 uppercase">{label}</label>
      {person ? (
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${person.gender === 'male' ? 'bg-male' : 'bg-female'}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{person.fullName}</p>
            <p className="text-xs text-neutral-ink-500">
              Đời {person.generation}
              {!person.isLineage && ` · ${person.gender === 'female' ? 'dâu' : 'rể'}`}
            </p>
          </div>
          <button onClick={onClear} className="rounded p-1 text-neutral-ink-400 hover:bg-stone-200" aria-label={`Đổi ${label.toLowerCase()}`}>
            <X size={14} />
          </button>
        </div>
      ) : (
        <SearchBox id={inputId} index={index} onPick={onPick} placeholder="Chọn người…" />
      )}
    </div>
  );
}

/**
 * Tính xưng hô: tính trực tiếp trên client bằng cùng thuật toán với API /api/kinship (shared/kinship.js).
 */
export function KinshipCalculator({ index, initialA, initialB, onShowPath }) {
  const [aId, setA] = useState(initialA ?? null);
  const [bId, setB] = useState(initialB ?? null);
  const [region, setRegion] = useState('bac');
  const graph = useMemo(() => createKinshipGraph(index.members, index.marriages), [index]);
  const A = aId ? index.byId.get(aId) : null;
  const B = bId ? index.byId.get(bId) : null;
  const result = useMemo(() => (aId && bId ? computeKinship(graph, aId, bId) : null), [graph, aId, bId]);

  return (
    <div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row">
        <Slot label="Người A" person={A} index={index} onPick={(m) => setA(m.id)} onClear={() => setA(null)} />
        <button
          onClick={() => {
            setA(bId);
            setB(aId);
          }}
          className="rotate-90 self-center rounded-full border border-stone-300 p-2 text-neutral-ink-500 transition hover:bg-stone-100 sm:rotate-0"
          title="Đổi chỗ"
        >
          <ArrowLeftRight size={16} />
        </button>
        <Slot label="Người B" person={B} index={index} onPick={(m) => setB(m.id)} onClear={() => setB(null)} />
      </div>

      {result && !result.found && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-800">{result.explanation}</p>}

      {result?.found && (
        <div className="mt-4">
          <div className="mb-3 flex gap-1 rounded-lg bg-stone-100 p-1">
            {REGIONS.map((r) => (
              <button
                key={r}
                onClick={() => setRegion(r)}
                className={`flex-1 rounded-md py-1.5 text-sm font-medium ${region === r ? 'bg-surface text-accent-700 shadow' : 'text-neutral-ink-500'}`}
              >
                {REGION_LABELS[r]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border-2 border-lacquer-600/30 bg-lacquer-50 p-4 text-center">
              <p className="text-xs text-neutral-ink-500">{A.fullName} gọi {B.fullName} là</p>
              <p className="mt-1 text-2xl font-extrabold text-accent-700">{result.aCallsB[region]}</p>
            </div>
            <div className="rounded-xl border-2 border-lacquer-600/30 bg-lacquer-50 p-4 text-center">
              <p className="text-xs text-neutral-ink-500">{B.fullName} gọi {A.fullName} là</p>
              <p className="mt-1 text-2xl font-extrabold text-accent-700">{result.bCallsA[region]}</p>
            </div>
          </div>
          {!/^(Vợ|Chồng|Chính)/.test(result.aCallsB[region]) && (
            <p className="mt-2 text-center text-sm text-neutral-ink-600">
              Khi trò chuyện: <b>{A.fullName}</b> xưng “{speech(result.bCallsA[region])}”, gọi “{speech(result.aCallsB[region])}”.
            </p>
          )}

          <div className="mt-4 hidden overflow-x-auto rounded-lg border border-stone-200 sm:block">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-stone-100 text-xs text-neutral-ink-500">
              <tr>
                <th className="px-3 py-1.5 text-left">Vùng miền</th>
                <th className="px-3 py-1.5 text-left">A gọi B</th>
                <th className="px-3 py-1.5 text-left">B gọi A</th>
              </tr>
            </thead>
            <tbody>
              {REGIONS.map((r) => (
                <tr key={r} className={`border-t border-stone-100 ${r === region ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-1.5 text-neutral-ink-500">{REGION_LABELS[r]}</td>
                  <td className="px-3 py-1.5 font-medium">{result.aCallsB[r]}</td>
                  <td className="px-3 py-1.5 font-medium">{result.bCallsA[r]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <RelationPath index={index} ids={result.pathIds} lcaId={result.lca?.id} />
          <details className="group mt-3 rounded-2xl bg-paper/70 px-4 py-3 text-sm text-[#5b4e41]">
            <summary className="cursor-pointer list-none font-medium text-ink marker:hidden">
              <span className="inline-flex items-center gap-1.5">
                <ChevronRight size={15} className="transition-transform group-open:rotate-90" /> Giải thích chi tiết
              </span>
            </summary>
            <p className="mt-2 leading-relaxed whitespace-pre-line">{result.explanation}</p>
          </details>
          <div className="mt-3 flex justify-end">
            <Button
              onClick={() => {
                onShowPath(result.pathIds, result.lca?.id);
                
              }}
            >
              <Route size={14} /> Hiển thị đường quan hệ trên cây
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}


const descendantStepLabels = {
  descendants: 'Tất cả con cháu',
  exactDepth: 'Sau đúng số đời',
};

function describeSteps(steps, depth, name) {
  return steps.reduce((description, step) => {
    const label = step === 'exactDepth'
      ? `con cháu cách ${depth || '…'} đời`
      : (RELATIVE_STEPS[step] ?? descendantStepLabels[step]).toLowerCase();
    return `${label} của ${description}`;
  }, name);
}

export function KinshipPageTools({ index, memberId, branches, onShowPath, onShowMember }) {
  const [mode, setMode] = useState('compare');
  const [comparison, setComparison] = useState({ key: 0 });
  const [personId, setPersonId] = useState(() => index.byId.has(memberId) ? memberId : null);
  const [group, setGroup] = useState('cousins');
  const [steps, setSteps] = useState(['father']);
  const [depth, setDepth] = useState('3');
  const finalStep = steps.at(-1);
  const hasDescendantScope = Object.hasOwn(descendantStepLabels, finalStep);
  const hasValidDepth = /^[1-9]\d*$/.test(depth) && Number.isSafeInteger(Number(depth));
  const person = index.byId.get(personId);
  const relativeIndex = useMemo(() => buildRelativeIndex(index.members, index.byId), [index]);
  const results = useMemo(() => {
    if (mode !== 'find' || !person) return [];
    return group === 'custom'
      ? findRelativesBySteps(relativeIndex, person, steps, hasValidDepth ? Number(depth) : null)
      : findRelatives(relativeIndex, person, group);
  }, [mode, relativeIndex, person, group, steps, depth, hasValidDepth]);
  const branchNames = useMemo(() => new Map(branches.map((branch) => [branch.id, branch.name])), [branches]);

  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-paper-dark p-1" role="group" aria-label="Chế độ tra cứu">
        {[['compare', 'Tính giữa hai người'], ['find', 'Tìm theo vai vế']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-11 rounded-lg px-2 text-sm font-semibold ${mode === value ? 'route-action-selected' : 'text-muted hover:bg-surface'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div hidden={mode !== 'compare'}>
        <KinshipCalculator key={comparison.key} index={index} initialA={comparison.a} initialB={comparison.b} onShowPath={onShowPath} />
      </div>

      {mode === 'find' && (
        <div className="space-y-4">
          <Slot label={person && person.id === memberId ? 'Tính từ tôi' : 'Tính từ thành viên'} person={person} index={index}
            onPick={(member) => setPersonId(member.id)} onClear={() => setPersonId(null)} />
          {!person && index.byId.has(memberId) && (
            <Button variant="secondary" onClick={() => setPersonId(memberId)}>Tính từ tôi</Button>
          )}
          <Field label="Vai vế cần tìm">
            <select className={inputCls} value={group} onChange={(event) => setGroup(event.target.value)}>
              {Object.entries(RELATIVE_GROUPS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              <option value="custom">Tìm theo từng bước</option>
            </select>
          </Field>
          {group === 'custom' && (
            <fieldset className="space-y-3 rounded-xl border border-line p-3">
              <legend className="px-1 text-sm font-semibold">Từng bước từ người làm mốc</legend>
              <p className="rounded-lg bg-lacquer-50 px-3 py-2 text-sm text-accent-800">
                Tìm {describeSteps(steps, depth, person?.fullName ?? 'người làm mốc')}
              </p>
              {steps.map((step, position) => (
                <div key={position} className="flex items-end gap-2">
                  <Field label={`Bước ${position + 1}`} className="min-w-0 flex-1">
                    <select className={`${inputCls} min-h-11`} value={step} onChange={(event) => {
                      const value = event.target.value;
                      setSteps((current) => current.map((item, i) => i === position ? value : item));
                    }}>
                      {Object.entries(RELATIVE_STEPS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      {position === steps.length - 1 && Object.entries(descendantStepLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </Field>
                  {steps.length > 1 && (
                    <Button type="button" variant="ghost" className="min-h-11 min-w-11" aria-label={`Bỏ bước ${position + 1}`}
                      onClick={() => setSteps((current) => current.filter((_, i) => i !== position))}>
                      <X size={16} />
                    </Button>
                  )}
                </div>
              ))}
              {finalStep === 'exactDepth' && (
                <Field label="Số đời tính từ người ở bước trước" hint="Con cách 1 đời, cháu cách 2 đời.">
                  <input type="number" min="1" step="1" inputMode="numeric" className={`${inputCls} min-h-11`}
                    value={depth} aria-invalid={!hasValidDepth} onChange={(event) => setDepth(event.target.value)} />
                </Field>
              )}
              {!hasDescendantScope && (
                <Button type="button" variant="secondary" onClick={() => setSteps((current) => [...current, 'child'])}>
                  <Plus size={16} /> Thêm bước
                </Button>
              )}
            </fieldset>
          )}
          <p role="status" className="text-sm text-muted">
            {!person
              ? 'Chọn một thành viên làm mốc để tìm người theo vai vế.'
              : group === 'custom' && finalStep === 'exactDepth' && !hasValidDepth
                ? 'Nhập số đời là số nguyên dương.'
                : results.length
                  ? `Tìm thấy ${results.length} người trong gia phả.`
                  : 'Chưa tìm thấy người phù hợp. Kiểm tra liên kết gia đình và thông tin thứ tự sinh nếu cần phân biệt anh, chị, em.'}
          </p>
          {results.length > 0 && (
            <ul className="space-y-2">
              {results.map(({ member, path }) => {
                const branchId = member.branchId ?? index.byId.get(nodeIdFor(index, member.id))?.branchId;
                const branch = branchNames.get(branchId);
                return (
                  <li key={member.id} className="rounded-xl border border-line bg-paper p-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-lacquer-100 font-semibold text-accent-800">
                        {member.avatarUrl
                          ? <img src={member.avatarUrl} alt="" loading="lazy" className="size-full object-cover" />
                          : member.fullName.trim().split(/\s+/).at(-1)?.[0]}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">{member.fullName}</p>
                        <p className="text-xs text-muted">{[member.generation && `Đời ${member.generation}`, branch].filter(Boolean).join(' · ')}</p>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted">{path.map(({ fullName }) => fullName).join(' → ')}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {nodeIdFor(index, member.id) != null && (
                        <Button variant="secondary" onClick={() => onShowMember(member.id)}>
                          <Route size={14} /> Xem trên cây
                        </Button>
                      )}
                      <Button variant="ghost" onClick={() => {
                        setComparison(({ key }) => ({ key: key + 1, a: person.id, b: member.id }));
                        setMode('compare');
                      }}>
                        Tra cách gọi
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function KinshipModal({ index, initialA, initialB, onClose, onShowPath }) {
  return (
    <Modal title="Tính xưng hô tự động" icon={<GitCompare size={18} />} onClose={onClose} width="max-w-2xl">
      <KinshipCalculator
        index={index}
        initialA={initialA}
        initialB={initialB}
        onShowPath={(ids, lca) => {
          onShowPath(ids, lca);
          onClose();
        }}
      />
    </Modal>
  );
}

/** Sơ đồ đường quan hệ: A → … → tổ tiên chung → … → B */
function RelationPath({ index, ids, lcaId }) {
  const people = (ids ?? []).map((id) => index.byId.get(id)).filter(Boolean);
  if (people.length < 2) return null;
  return (
    <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] text-gold-600 uppercase">
        <Users size={13} /> Đường quan hệ
      </p>
      <ol className="stagger flex flex-wrap items-center gap-y-2">
        {people.map((p, i) => {
          const isLca = p.id === lcaId;
          const isEnd = i === 0 || i === people.length - 1;
          return (
            <li key={p.id} className="flex items-center">
              {i > 0 && <ChevronRight size={15} className="mx-1 shrink-0 text-[#c9b99f]" aria-hidden="true" />}
              <span
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px] ${
                  isLca
                    ? 'border-[#2f8a5b]/40 bg-[#e9f6ef] font-semibold text-[#1f6b45]'
                    : isEnd
                      ? 'border-lacquer-200 bg-lacquer-50 font-semibold text-accent-800'
                      : 'border-line bg-paper/60 text-[#5b4e41]'
                }`}
              >
                <i className={`h-2 w-2 shrink-0 rounded-full ${p.gender === 'male' ? 'bg-male' : 'bg-female'}`} />
                <span className="font-serif">{p.fullName}</span>
                {isLca && <span className="rounded-full bg-[#2f8a5b] px-1.5 py-px text-[10px] font-bold text-white">Tổ chung</span>}
                <span className="text-[11px] font-normal text-muted">đ.{p.generation}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
