import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Monitor } from 'lucide-react';
import { Modal, Button, inputCls } from './ui.jsx';

export default function AppearanceModal({ onClose }) {
  const [mode, setMode] = useState(document.documentElement.dataset.themePreference || 'system');
  const [size, setSize] = useState(() => {
    try { return localStorage.getItem('giapha.textSize') || 'normal'; } catch { return 'normal'; }
  });
  const changeTheme = (value) => {
    setMode(value);
    document.documentElement.dataset.themePreference = value;
    try { localStorage.setItem('giapha.theme', value); } catch {}
    window.dispatchEvent(new Event('giapha:theme'));
  };
  const changeSize = (value) => {
    setSize(value);
    document.documentElement.style.fontSize = ({ normal: '16px', large: '18px', largest: '20px' })[value];
    try { localStorage.setItem('giapha.textSize', value); } catch {}
  };
  return createPortal(
    <Modal title="Giao diện" icon={<Monitor size={20} />} onClose={onClose} fullScreenOnMobile
      footer={<Button variant="secondary" onClick={() => { changeTheme('system'); changeSize('normal'); }}>Đặt lại mặc định</Button>}>
      <div className="space-y-6">
        <p className="text-sm text-muted">Áp dụng ngay và lưu trên thiết bị này.</p>
        <label className="block space-y-2">
          <span className="font-semibold">Chế độ hiển thị</span>
          <select className={inputCls} value={mode} onChange={(event) => changeTheme(event.target.value)}>
            <option value="system">Theo thiết bị</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
            <option value="auto">Tự động theo giờ Việt Nam</option>
          </select>
        </label>
        <fieldset>
          <legend className="mb-2 font-semibold">Cỡ chữ</legend>
          <div className="flex flex-wrap gap-2">
            {[['normal', 'Mặc định'], ['large', 'Lớn'], ['largest', 'Rất lớn']].map(([value, label]) => (
              <Button key={value} variant={size === value ? 'primary' : 'secondary'} aria-pressed={size === value}
                className="min-h-11" onClick={() => changeSize(value)}>{label}</Button>
            ))}
          </div>
        </fieldset>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="font-serif font-bold">Gia phả Họ Đỗ</p>
          <p className="mt-2 text-sm text-muted">Xem hồ sơ thành viên, tìm người trong họ và theo dõi ngày giỗ.</p>
        </div>
      </div>
    </Modal>, document.body);
}
