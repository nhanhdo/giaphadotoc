import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudUpload, Database, Download, History, RefreshCw, Upload } from 'lucide-react';
import { api } from '../api.js';
import { download } from '../lib/download.js';
import { Badge, Button, ErrorBox, Field, Modal, inputCls } from '../components/ui.jsx';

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
const CONFIRM_RESTORE = 'KHÔI PHỤC';
const MAX_RESTORE_FILE = 10 * 1024 * 1024;
const sectionStyle = 'rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-6';

function SectionHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-3 text-base font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-lacquer-50 text-accent-700"><Icon size={18} aria-hidden="true" /></span>
      {children}
    </h2>
  );
}

export default function BackupPage({ canRestore, onRestored }) {
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState('automatic');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const restoreFile = useRef(null);
  const [restore, setRestore] = useState(null);
  const [confirmation, setConfirmation] = useState('');
  const [restoreError, setRestoreError] = useState(null);
  const fresh = result?.page === page && result.kind === kind && result.revision === revision;
  const data = fresh ? result.data : null;
  const loadError = fresh ? result.error : null;
  const loading = !fresh;

  useEffect(() => {
    let active = true;
    api.backupStatus(page, kind).then(
      (data) => { if (active) setResult({ page, kind, revision, data }); },
      (error) => { if (active) setResult({ page, kind, revision, error }); },
    );
    return () => { active = false; };
  }, [page, kind, revision]);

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
        setKind('all');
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

  async function previewRestore(getFile) {
    if (pending.current) return;
    pending.current = true;
    setBusy('validate');
    setError(null);
    setMessage('');
    try {
      const file = await getFile();
      if (file.blob.size > MAX_RESTORE_FILE) throw new Error('Chọn tệp JSON có dung lượng tối đa 10 MB.');
      let snapshot;
      try {
        snapshot = JSON.parse(await file.blob.text());
      } catch {
        throw new Error('Tệp bạn chọn không phải JSON hợp lệ.');
      }
      const preview = await api.validateBackup(snapshot);
      setConfirmation('');
      setRestoreError(null);
      setRestore({ ...preview, filename: file.filename, snapshot });
    } catch (error) {
      setError(error);
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  async function commitRestore(event) {
    event.preventDefault();
    if (!restore || pending.current || confirmation.trim().toUpperCase() !== CONFIRM_RESTORE) return;
    pending.current = true;
    setBusy('restore');
    setRestoreError(null);
    try {
      await api.restoreBackup(restore.snapshot, CONFIRM_RESTORE);
      setRestore(null);
      setMessage('Đã khôi phục gia phả. Bản dữ liệu trước khi khôi phục có trong lịch sử sao lưu.');
      setKind('all');
      setPage(1);
      refresh();
      onRestored();
    } catch (error) {
      setRestoreError(error);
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
          <SectionHeading icon={History}>{kind === 'automatic' ? 'Bản sao lưu tự động' : 'Lịch sử sao lưu'}</SectionHeading>
          <Button variant="ghost" onClick={refresh} disabled={loading}>
            <RefreshCw size={16} aria-hidden="true" /> Làm mới
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Loại bản sao lưu">
          {[['automatic', 'Tự động'], ['all', 'Tất cả bản sao']].map(([value, label]) => (
            <Button key={value} variant={kind === value ? 'primary' : 'secondary'} aria-pressed={kind === value}
              onClick={() => {
                setKind(value);
                setPage(1);
              }}>
              {label}
            </Button>
          ))}
        </div>
        {kind === 'automatic' && data && (
          <p className="mt-3 text-sm text-muted">
            {data.automatic ? 'Lịch sao lưu lên cloud hằng ngày từ 02:00, giờ Việt Nam.' :
              data.cloudAvailable ? 'Lịch sao lưu tự động đang tắt.' : 'Cần cấu hình Cloudinary để bật sao lưu tự động.'}
          </p>
        )}
        {loadError && <div role="alert" className="mt-3"><ErrorBox error={loadError} /></div>}
        {loading && <p className="mt-3 text-sm text-muted">Đang tải lịch sử…</p>}
        {data?.records.length === 0 && (
          <p className="mt-3 text-sm text-muted">
            {kind === 'automatic' ? 'Chưa có bản sao lưu tự động.' : 'Chưa có bản sao lưu trong lịch sử.'}
          </p>
        )}
        {data?.records.length > 0 && (
          <ul className="mt-3 divide-y divide-line">
            {data.records.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge color={record.safety ? 'amber' : record.scheduledFor ? 'green' : 'stone'}>{record.safety ? 'Trước khôi phục' : record.scheduledFor ? 'Tự động' : 'Thủ công'}</Badge>
                  <div>
                    <p className="text-sm font-semibold">{dateFormat.format(new Date(record.createdAt))}</p>
                    <p className="text-xs text-muted">{fileSizes.format(record.sizeBytes / 1024)} KB</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => runBackup('download', record)} disabled={Boolean(busy)}
                    aria-label={`Tải bản sao lưu lúc ${dateFormat.format(new Date(record.createdAt))}`}>
                    <Download size={15} aria-hidden="true" /> {busy === record.id ? 'Đang tải…' : 'Tải'}
                  </Button>
                  {canRestore && (
                    <Button variant="ghost" disabled={Boolean(busy)} onClick={() => previewRestore(() => api.downloadCloudBackup(record.id))}>
                      Dùng để khôi phục
                    </Button>
                  )}
                </div>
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
      {canRestore && (
        <section className={sectionStyle}>
          <SectionHeading icon={Upload}>Khôi phục dữ liệu</SectionHeading>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Chọn tệp JSON đã sao lưu hoặc dùng một bản trong lịch sử. Bạn sẽ xem trước số bản ghi và xác nhận trước khi thay thế dữ liệu.
          </p>
          <input ref={restoreFile} type="file" accept=".json,application/json" hidden onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) previewRestore(() => ({ blob: file, filename: file.name }));
          }} />
          <Button className="mt-4 min-h-11" variant="danger" disabled={Boolean(busy)} onClick={() => restoreFile.current?.click()}>
            <Upload size={16} aria-hidden="true" /> {busy === 'validate' ? 'Đang kiểm tra tệp…' : 'Chọn tệp sao lưu'}
          </Button>
        </section>
      )}
      {restore && canRestore && (
        <Modal title="Xác nhận khôi phục gia phả" onClose={busy === 'restore' ? undefined : () => setRestore(null)}
          footer={
            <>
              <Button variant="secondary" disabled={busy === 'restore'} onClick={() => setRestore(null)}>Hủy</Button>
              <Button variant="danger" type="submit" form="confirm-backup-restore"
                disabled={Boolean(busy) || confirmation.trim().toUpperCase() !== CONFIRM_RESTORE}>
                {busy === 'restore' ? 'Đang khôi phục…' : 'Thay thế dữ liệu gia phả'}
              </Button>
            </>
          }>
          <form id="confirm-backup-restore" onSubmit={commitRestore} className="space-y-4">
            <div>
              <p className="break-all text-sm font-semibold">{restore.filename}</p>
              <p className="text-xs text-muted">Tạo lúc {dateFormat.format(new Date(restore.createdAt))}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              {Object.entries(TABLE_LABELS).map(([key, label]) => (
                <div key={key} className="rounded-lg bg-paper p-2">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-sm font-semibold">{numbers.format(restore.counts[key === 'parentChild' ? 'parent_child' : key])}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              Thao tác thay thế dữ liệu gia phả hiện tại. Hệ thống sẽ giữ một bản trước khi khôi phục. Các liên kết đến hồ sơ thành viên không còn trong tệp sẽ được gỡ.
            </p>
            <ErrorBox error={restoreError} />
            <Field label={`Nhập ${CONFIRM_RESTORE} để xác nhận`}>
              <input className={inputCls} value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
                disabled={busy === 'restore'} autoComplete="off" />
            </Field>
          </form>
        </Modal>
      )}
    </div>
  );
}
