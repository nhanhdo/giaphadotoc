import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Monitor } from 'lucide-react';
import { Modal, Button, inputCls } from './ui.jsx';

import { accentColors, applyAccent } from '../lib/appearance.js';

export default function AppearanceModal({ onClose }) {
  const [accent, setAccent] = useState(document.documentElement.dataset.accent || accentColors[0][0]);
  const changeAccent = (value) => {
    const color = applyAccent(value);
    setAccent(color);
    try { localStorage.setItem('giapha.accent', color); } catch {}
  };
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
      footer={<Button variant="secondary" onClick={() => { changeTheme('system'); changeSize('normal'); changeAccent(accentColors[0][0]); }}>Đặt lại mặc định</Button>}>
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
          <legend className="mb-2 font-semibold">Màu chủ đạo</legend>
          <p className="mb-3 text-sm text-muted">{accentColors.find(([color]) => color === accent)?.[1] || 'Màu tùy chọn'}</p>
          <div className="flex flex-wrap gap-3">
            {accentColors.map(([color, label]) => (
              <button key={color} type="button" aria-label={label} aria-pressed={accent === color}
                onClick={() => changeAccent(color)}
                className="grid size-11 place-items-center rounded-full border-2 border-line text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                style={{ backgroundColor: color }}>
                {accent === color && <Check size={22} aria-hidden="true" />}
              </button>
            ))}
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="color" aria-label="Màu chủ đạo tùy chọn" value={accent}
                onChange={(event) => changeAccent(event.target.value)} className="size-11 cursor-pointer rounded-full" />
              Tùy chọn
            </label>
          </div>
        </fieldset>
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
