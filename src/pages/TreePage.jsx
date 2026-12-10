import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, GitBranch, Layers, Map, Maximize, Minus, Plus, Route, SlidersHorizontal, Sparkles, UserPlus, X } from 'lucide-react';
import { useApp } from '../context.js';
import { ancestorsOf, defaultCollapsed, nodeIdFor } from '../lib/treeModel.js';
import FamilyTree from '../components/FamilyTree.jsx';
import MemberDrawer from '../components/MemberDrawer.jsx';
import { Button } from '../components/ui.jsx';

export default function TreePage({ request, visible = true }) {
  const app = useApp();
  const { index, branches } = app;

  const [collapsed, setCollapsed] = useState(() => (index ? defaultCollapsed(index) : new Set()));
  const [rootId, setRootId] = useState(null);
  const [maxGeneration, setMaxGeneration] = useState(null);
  const [dimGeneration, setDimGeneration] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [pathIds, setPathIds] = useState(null);
  const [pendingFocus, setPendingFocus] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const treeRef = useRef(null);
  const drawerRef = useRef(null);

  // người vừa bị xóa -> đóng drawer
  useEffect(() => {
    if (app.lastDeletedId && app.lastDeletedId === selectedId) setSelectedId(null);
  }, [app.lastDeletedId, selectedId]);

  /** Mở các nhánh cha, bỏ lọc nếu cần, rồi zoom tới người đó */
  const reveal = useCallback(
    (ids, focusId) => {
      if (!index) return;
      const nodeIds = ids.map((id) => nodeIdFor(index, id)).filter(Boolean);
      if (!nodeIds.length) return;
      const toOpen = new Set(nodeIds.flatMap((id) => ancestorsOf(index, id)));
      setCollapsed((c) => {
        const n = new Set(c);
        toOpen.forEach((id) => n.delete(id));
        return n;
      });
      if (rootId && nodeIds.some((id) => id !== rootId && !ancestorsOf(index, id).includes(rootId))) setRootId(null);
      if (maxGeneration && nodeIds.some((id) => index.byId.get(id).generation > maxGeneration)) setMaxGeneration(null);
      const targetId = nodeIdFor(index, focusId ?? ids[0]);
      if (targetId != null) setPendingFocus({ id: targetId });
    },
    [index, rootId, maxGeneration],
  );

  // Yêu cầu từ trang khác / ô tìm kiếm: hiển thị người trên cây
  useEffect(() => {
    if (!request || !index) return;
    reveal(request.ids, request.focusId);
    if (request.select) {
      setSelectedId(request.ids[0]);
      setHighlightId(nodeIdFor(index, request.ids[0]));
    }
    setPathIds(request.path ? request.ids : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce, index]);

  // FamilyTree (component con) đã cập nhật bố cục trước effect này
  useEffect(() => {
    // chỉ zoom khi trang đang hiển thị (lúc ẩn kích thước SVG = 0)
    if (!visible || !pendingFocus) return;
    const rightInset = drawerRef.current?.offsetWidth ?? 0;
    if (treeRef.current?.focus(pendingFocus.id, { keepScale: pendingFocus.keepScale, rightInset })) {
      setPendingFocus(null);
    }
  }, [visible, pendingFocus, collapsed, rootId, maxGeneration]);

  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(null), 4500);
    return () => clearTimeout(t);
  }, [highlightId]);

  const toggle = useCallback((id) => {
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  const refit = () => setTimeout(() => treeRef.current?.fit(), 500);
  const collapseAll = () => {
    const s = new Set();
    for (const [id, kids] of index.childrenOf) if (kids.length) s.add(id);
    index.roots.forEach((r) => s.delete(r.id));
    if (rootId) s.delete(rootId);
    setCollapsed(s);
    refit();
  };
  const expandAll = () => {
    setCollapsed(new Set());
    refit();
  };

  const onAction = (action, member) => (action === 'delete' ? app.deleteMember(member) : app.openForm(action, member));

  const filtersActive = rootId != null || dimGeneration != null || maxGeneration != null;
  const stats = useMemo(() => {
    if (!index) return null;
    const lineage = index.members.filter((m) => m.isLineage);
    return { people: lineage.length, alive: lineage.filter((m) => m.isAlive).length, gens: index.generations.length };
  }, [index]);

  if (!index) return null;
  if (index.roots.length === 0)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <p className="font-serif text-xl text-accent-800">Gia phả chưa có dữ liệu</p>
        <p className="text-sm text-muted">Bắt đầu bằng việc ghi danh vị thủy tổ của dòng họ.</p>
        {app.can('member:write') && (
          <Button variant="add" onClick={() => app.openForm('root', null)}>
            <UserPlus size={15} /> Thêm thủy tổ
          </Button>
        )}
      </div>
    );

  return (
    <div className="relative h-full">
      <FamilyTree
        ref={treeRef}
        index={index}
        collapsed={collapsed}
        rootId={rootId}
        maxGeneration={maxGeneration}
        selectedId={selectedId}
        highlightId={highlightId}
        pathIds={pathIds}
        dimGeneration={dimGeneration}
        onSelect={(id) => {
          setSelectedId(id);
          const targetId = nodeIdFor(index, id);
          if (targetId != null) setPendingFocus({ id: targetId, keepScale: true });
        }}
        onJumpToSpouse={(id) => { setSelectedId(id); reveal([id], id); }}
        onToggle={toggle}
        showMap={showMap}
      />

      {/* Thanh lọc nổi */}
      <div className="pointer-events-none absolute top-3 right-3 left-[52px] z-20 flex min-w-0 flex-col items-start gap-2 sm:top-4 sm:right-5 sm:left-[76px]">
        <button
          type="button"
          aria-expanded={showFilters}
          aria-controls="tree-filters"
          onClick={() => setShowFilters((open) => !open)}
          className="glass pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium route-ink hover:bg-surface"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Bộ lọc
          <ChevronDown size={15} aria-hidden="true" className={showFilters ? 'rotate-180' : ''} />
        </button>
        <div
          id="tree-filters"
          role="group"
          aria-label="Bộ lọc cây gia phả"
          className={`glass pointer-events-auto max-w-full flex-wrap items-center gap-1 rounded-2xl p-1.5 ${showFilters ? 'flex' : 'hidden'}`}
        >
          <FilterSelect
            icon={GitBranch}
            value={rootId ?? ''}
            active={rootId != null}
            onChange={(v) => {
              setRootId(v ? Number(v) : null);
              refit();
            }}
            title="Lọc theo chi / nhánh"
          >
            <option value="">Tất cả các chi</option>
            {branches.map((b) => (
              <option key={b.id} value={b.founderId}>
                {b.parentId ? '  └ ' : ''}
                {b.name} · {b.memberCount} người
              </option>
            ))}
          </FilterSelect>
          <FilterSelect icon={Sparkles} value={dimGeneration ?? ''} active={dimGeneration != null} onChange={(v) => setDimGeneration(v ? Number(v) : null)} title="Làm nổi bật một đời">
            <option value="">Nổi bật đời…</option>
            {index.generations.map((g) => (
              <option key={g} value={g}>
                Nổi bật đời {g}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            icon={Layers}
            value={maxGeneration ?? ''}
            active={maxGeneration != null}
            onChange={(v) => {
              setMaxGeneration(v ? Number(v) : null);
              refit();
            }}
            title="Chỉ hiển thị tới đời"
          >
            <option value="">Hiện mọi đời</option>
            {index.generations.map((g) => (
              <option key={g} value={g}>
                Hiện tới đời {g}
              </option>
            ))}
          </FilterSelect>
          <button
            type="button"
            aria-expanded={showMap}
            aria-controls="tree-overview"
            onClick={() => setShowMap((open) => !open)}
            className={`flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:bg-lacquer-50 ${showMap ? 'bg-lacquer-50 text-accent-800' : 'text-muted'}`}
          >
            <Map size={15} aria-hidden="true" /> Bản đồ
          </button>
          {filtersActive && (
            <button
              onClick={() => {
                setRootId(null);
                setDimGeneration(null);
                setMaxGeneration(null);
                refit();
              }}
              className="flex min-h-9 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-accent-700 transition hover:bg-lacquer-50"
            >
              <X size={13} /> Bỏ lọc
            </button>
          )}
        </div>
        {pathIds && (
          <div className="pop-in pointer-events-auto flex max-w-full items-center gap-2 rounded-xl bg-[#276746] py-1 pr-1 pl-3 text-xs text-white shadow-sm sm:text-sm">
            <Route size={15} className="shrink-0" aria-hidden="true" />
            <span role="status">Đang hiển thị đường quan hệ</span>
            <button onClick={() => setPathIds(null)} className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/15 hover:bg-white/25" aria-label="Tắt đường quan hệ">
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Điều khiển zoom */}
      <div
        className={`glass absolute bottom-3 z-20 flex-col overflow-hidden rounded-2xl transition-[right] duration-300 sm:bottom-5 ${
          selectedId ? 'hidden md:flex md:right-[calc(28rem+1.25rem)]' : 'right-3 flex sm:right-5'
        }`}
      >
        {[
          [Plus, 'Phóng to', () => treeRef.current?.zoomBy(1.3)],
          [Minus, 'Thu nhỏ', () => treeRef.current?.zoomBy(1 / 1.3)],
          [Maximize, 'Vừa màn hình', () => treeRef.current?.fit()],
          null,
          [ChevronsUpDown, 'Mở rộng tất cả', expandAll],
          [ChevronsDownUp, 'Thu gọn tất cả', collapseAll],
        ].map((item, i) =>
          item ? (
            <button key={item[1]} onClick={item[2]} title={item[1]} aria-label={item[1]} className="grid size-11 place-items-center text-[#6b5d4f] transition hover:bg-lacquer-50 hover:text-accent-700">
              {createElement(item[0], { size: 17 })}
            </button>
          ) : (
            <span key={i} className="mx-2 h-px bg-line" />
          ),
        )}
      </div>

      {/* Chú giải + thống kê */}
      <div className="glass absolute bottom-5 left-[76px] z-20 hidden items-center gap-4 rounded-2xl px-4 py-2 text-[11.5px] text-[#6b5d4f] lg:flex">
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-1.5 rounded-full bg-male" /> Nam
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-1.5 rounded-full bg-female" /> Nữ
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-0 w-0 border-t-[9px] border-l-[9px] border-t-[#1f1a17] border-l-transparent" /> Đã mất
        </span>
        <span className="flex items-center gap-1.5">
          <i className="w-4 border-t-2 border-dashed border-[#c9b99f]" /> Con nuôi
        </span>
        {stats && (
          <span className="border-l border-line pl-4 text-[#8a7b69]">
            <b className="font-semibold text-ink">{stats.people}</b> người · <b className="font-semibold text-ink">{stats.gens}</b> đời ·{' '}
            <b className="font-semibold text-ink">{stats.alive}</b> còn sống
          </span>
        )}
      </div>

      {selectedId && (
        <MemberDrawer
          drawerRef={drawerRef}
          memberId={selectedId}
          user={app.user}
          onClose={() => setSelectedId(null)}
          onNavigate={(id) => {
            setSelectedId(id);
            reveal([id]);
          }}
          onShowOnTree={(id) => {
            reveal([id]);
            setHighlightId(nodeIdFor(index, id));
          }}
          onAction={onAction}
          onKinship={(m) => app.openKinship(m.id)}
        />
      )}
    </div>
  );
}

function FilterSelect({ icon: Icon, value, onChange, active, title, children }) {
  return (
    <label
      title={title}
      className={`relative flex min-h-9 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-xl py-1.5 pr-9 pl-2.5 text-[13px] whitespace-nowrap transition ${
        active ? 'bg-lacquer-50 font-medium text-accent-800 ring-1 ring-lacquer-200' : 'text-[#5b4e41] hover:bg-paper-dark/70'
      }`}
    >
      <Icon size={15} aria-hidden="true" className={`shrink-0 ${active ? 'text-accent-600' : 'text-[#a3957f]'}`} />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={title} className="min-w-0 cursor-pointer appearance-none truncate bg-transparent">
        {children}
      </select>
      <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-3 text-[#a3957f]" />
    </label>
  );
}
