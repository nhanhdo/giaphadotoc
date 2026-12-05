import { lazy, Suspense, useState } from 'react';
import { ArrowDownRight, Compass, Flower2, Landmark, Moon, Sun, Trees } from 'lucide-react';
import { Button } from '../components/ui.jsx';
import overview from '../assets/ancestral-hall/overview.webp';
import gate from '../assets/ancestral-hall/gate.webp';
import pond from '../assets/ancestral-hall/pond.webp';
import hall from '../assets/ancestral-hall/hall.webp';

const AncestralHallScene = lazy(() => import('../components/ancestral-hall/AncestralHallScene.jsx'));
const POSTERS = { overview, gate, pond, hall };

const VIEWS = [
  { id: 'overview', icon: Compass, label: 'Toàn cảnh', detail: 'Nhìn dọc trục sân đón, qua cổng tam quan và hồ sen đến chính điện. Hai dãy hành lang nối sân thờ với hậu đường.' },
  { id: 'gate', icon: Trees, label: 'Cổng tam quan', detail: 'Sân đón có hai đình nghỉ, bồn hoa và lối lát gạch son dẫn đến cổng tam quan.' },
  { id: 'pond', icon: Flower2, label: 'Hồ sen', detail: 'Mặt nước và hai cây mai vàng ôm lấy lối cầu dẫn vào sân thờ.' },
  { id: 'hall', icon: Landmark, label: 'Chính điện', detail: 'Nhà thờ năm gian với cột son, cửa bức bàn, mái chồng và hai hàng trúc bên sân.' },
];

export default function AncestralHallPage() {
  const [view, setView] = useState('overview');
  const [night, setNight] = useState(false);
  const [sceneStatus, setSceneStatus] = useState('loading');
  const active = VIEWS.find((item) => item.id === view);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-6 sm:px-6 sm:pt-6">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl leading-tight font-bold text-ink sm:text-4xl">Từ đường Đỗ tộc</h1>
            <p className="mt-1.5 text-sm text-muted">Phối cảnh 3D khuôn viên nhà thờ họ từ sân đón đến hậu đường.</p>
          </div>
          {sceneStatus === 'ready' && (
            <div role="group" aria-label="Ánh sáng khuôn viên" className="flex gap-1 rounded-2xl border border-line bg-white p-1">
              <Button variant={night ? 'ghost' : 'primary'} className="min-h-10" aria-pressed={!night} onClick={() => setNight(false)}>
                <Sun size={16} aria-hidden="true" /> Ban ngày
              </Button>
              <Button variant={night ? 'primary' : 'ghost'} className="min-h-10" aria-pressed={night} onClick={() => setNight(true)}>
                <Moon size={16} aria-hidden="true" /> Đèn lồng
              </Button>
            </div>
          )}
        </header>

        <section aria-label="Khám phá khuôn viên từ đường" className="overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-[var(--shadow-soft)]">
          <div className="relative isolate h-[clamp(24rem,60vw,43rem)] overflow-hidden bg-[#b8d4ce]">
            {sceneStatus !== 'ready' && (
              <img
                src={POSTERS[view]}
                alt={`Phối cảnh Từ đường Đỗ tộc · ${active.label}`}
                className="absolute inset-0 size-full object-contain"
              />
            )}
            <Suspense fallback={null}>
              <AncestralHallScene view={view} night={night} visible={sceneStatus === 'ready'} onStatus={setSceneStatus} />
            </Suspense>
            {sceneStatus === 'ready' && (
              <p className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-[#192b24]/90 px-3 py-1.5 text-xs text-white sm:bottom-4 sm:left-4">
                <ArrowDownRight size={14} aria-hidden="true" /> Kéo để xoay · Cuộn hoặc chụm để thu phóng
              </p>
            )}
            {sceneStatus === 'loading' && (
              <p role="status" className="absolute bottom-4 left-4 rounded-full bg-white/95 px-3 py-1.5 text-sm text-ink">
                Đang tải phối cảnh…
              </p>
            )}
            {sceneStatus === 'fallback' && (
              <p role="status" className="absolute bottom-4 left-4 rounded-full bg-white/95 px-3 py-1.5 text-sm text-ink">
                Thiết bị đang hiển thị phối cảnh tĩnh.
              </p>
            )}
          </div>
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.62fr)] lg:items-center">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Chọn góc nhìn">
              {VIEWS.map(({ id, icon: Icon, label }) => (
                <Button
                  key={id}
                  variant={id === view ? 'primary' : 'secondary'}
                  className="min-h-11 justify-start px-2.5 sm:justify-center"
                  aria-pressed={id === view}
                  onClick={() => setView(id)}
                >
                  <Icon size={15} className="shrink-0" aria-hidden="true" /> {label}
                </Button>
              ))}
            </div>
            <p aria-live="polite" className="text-sm leading-relaxed text-muted lg:border-l lg:border-line lg:pl-5">{active.detail}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
