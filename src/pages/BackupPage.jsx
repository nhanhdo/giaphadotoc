import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudUpload, Database, Download, History, RefreshCw } from 'lucide-react';
import { api } from '../api.js';
import { download } from '../lib/download.js';
import { Badge, Button, ErrorBox } from '../components/ui.jsx';

const TABLE_LABELS = {
  members: 'Thành viên',
  parentChild: 'Quan hệ cha mẹ và con',
  marriages: 'Hôn nhân',
  branches: 'Chi / Nhánh',
};
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const numbers = new Intl.NumberFormat('vi-VN');
const fileSizes = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const sectionStyle = 'rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-6';

function SectionHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-3 text-base font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-lacquer-50 text-accent-700"><Icon size={18} aria-hidden="true" /></span>
      {children}
    </h2>
  );
}

export default function BackupPage() {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const fresh = result?.page === page && result.revision === revision;
  const data = fresh ? result.data : null;
  const loadError = fresh ? result.error : null;
  const loading = !fresh;

  useEffect(() => {
    let active = true;
    api.backupStatus(page).then(
      (data) => { if (active) setResult({ page, revision, data }); },
      (error) => { if (active) setResult({ page, revision, error }); },
    );
    return () => { active = false; };
  }, [page, revision]);

  const refresh = () => setRevision((value) => value + 1);

  async function runBackup(action, record) {
    if (pending.current) return;
    pending.current = true;
    setBusy(record?.id ?? action);
    setError(null);
    setMessage('');
    try {
      if (action === 'cloud') {
        await api.saveBackupToCloud();
        setMessage('Đã lưu bản sao riêng tư trên cloud.');
        setPage(1);
        refresh();
      } else {
        const file = record ? await api.downloadCloudBackup(record.id) : await api.backup();
        download(file.blob, file.filename);
        setMessage(`Đã gửi tệp ${file.filename} tới trình duyệt.`);
      }
    } catch (error) {
      setError(error);
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-lacquer-50 px-4 py-3">
        <div className="flex items-center gap-3">
          <Cloud size={21} className="text-accent-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Bản lưu cloud gần nhất</p>
            <p className="text-sm text-muted">
              {loading ? 'Đang kiểm tra…' : loadError ? 'Chưa tải được' : data?.latestAt ? dateFormat.format(new Date(data.latestAt)) : 'Chưa có bản lưu'}
            </p>
          </div>
        </div>
        {data?.automatic && <Badge color="green">Hằng ngày từ 02:00 · Giờ Việt Nam</Badge>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={sectionStyle}>
          <SectionHeading icon={Download}>Sao lưu thủ công</SectionHeading>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Tệp JSON chứa hồ sơ và các quan hệ gia phả. Ảnh trên hệ thống được lưu bằng mã tham chiếu.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => runBackup('local')} disabled={Boolean(busy)}>
              <Download size={16} aria-hidden="true" /> {busy === 'local' ? 'Đang chuẩn bị…' : 'Tải xuống JSON'}
            </Button>
            <Button className="min-h-11" variant="secondary" onClick={() => runBackup('cloud')} disabled={Boolean(busy) || !data?.cloudAvailable}>
              <CloudUpload size={17} aria-hidden="true" /> {busy === 'cloud' ? 'Đang lưu…' : 'Lưu lên cloud ngay'}
            </Button>
          </div>
          {data && !data.cloudAvailable && <p className="mt-3 text-sm text-muted">Lưu cloud chưa được cấu hình.</p>}
          <p className="mt-4 rounded-xl bg-gold-100 p-3 text-sm text-ink">
            Tệp chứa thông tin cá nhân. Giữ tệp ở nơi chỉ người được phép mới truy cập.
          </p>
        </section>

        <section className={sectionStyle} aria-busy={loading}>
          <SectionHeading icon={Database}>Dữ liệu hiện tại</SectionHeading>
          {data && (
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              {Object.entries(TABLE_LABELS).map(([key, label]) => (
                <div key={key} className="rounded-xl bg-paper px-3 py-2.5">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-0.5 text-lg font-semibold tabular-nums">{numbers.format(data.counts[key])}</dd>
                </div>
              ))}
            </dl>
          )}
          {loading && <p className="mt-3 text-sm text-muted">Đang tải số liệu…</p>}
        </section>
      </div>

      {error && <div role="alert"><ErrorBox error={error} /></div>}
      {message && <p role="status" className="text-sm text-accent-700">{message}</p>}

      <section className={sectionStyle} aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading icon={History}>Lịch sử sao lưu cloud</SectionHeading>
          <Button variant="ghost" onClick={refresh} disabled={loading}>
            <RefreshCw size={16} aria-hidden="true" /> Làm mới
          </Button>
        </div>
        {loadError && <div role="alert" className="mt-3"><ErrorBox error={loadError} /></div>}
        {loading && <p className="mt-3 text-sm text-muted">Đang tải lịch sử…</p>}
        {data?.records.length === 0 && <p className="mt-3 text-sm text-muted">Chưa có bản sao lưu trên cloud.</p>}
        {data?.records.length > 0 && (
          <ul className="mt-3 divide-y divide-line">
            {data.records.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge color={record.scheduledFor ? 'green' : 'stone'}>{record.scheduledFor ? 'Tự động' : 'Thủ công'}</Badge>
                  <div>
                    <p className="text-sm font-semibold">{dateFormat.format(new Date(record.createdAt))}</p>
                    <p className="text-xs text-muted">{fileSizes.format(record.sizeBytes / 1024)} KB</p>
                  </div>
                </div>
                <Button variant="secondary" onClick={() => runBackup('download', record)} disabled={Boolean(busy)}
                  aria-label={`Tải bản sao lưu lúc ${dateFormat.format(new Date(record.createdAt))}`}>
                  <Download size={15} aria-hidden="true" /> {busy === record.id ? 'Đang tải…' : 'Tải'}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {(page > 1 || data?.hasNext) && (
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button variant="secondary" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Trang trước</Button>
            <span className="text-sm text-muted">Trang {page}</span>
            <Button variant="secondary" disabled={loading || !data?.hasNext} onClick={() => setPage(page + 1)}>Trang sau</Button>
          </div>
        )}
      </section>
    </div>
  );
}
