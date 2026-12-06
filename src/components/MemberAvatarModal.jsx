import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api.js';
import LoadingSpinner from './LoadingSpinner.jsx';
import { Button, ErrorBox, Field, Modal, inputCls } from './ui.jsx';

export default function MemberAvatarModal({ member, onClose, onSaved }) {
  const [source, setSource] = useState(null);
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [ready, setReady] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const image = useRef(null);
  const submitting = useRef(false);

  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    setReady(false);
    setSource(null);
    setError(null);
    setPosition({ x: 50, y: 50 });
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError(new Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 10 MB.'));
      return;
    }
    setSource(URL.createObjectURL(file));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting.current || !ready || (member.isAlive && !consent)) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const portrait = image.current;
      const { naturalWidth: width, naturalHeight: height } = portrait;
      const side = Math.min(width, height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 480;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 480, 480);
      context.drawImage(portrait, (width - side) * position.x / 100, (height - side) * position.y / 100, side, side, 0, 0, 480, 480);
      const { avatarUrl } = await api.saveMemberAvatar(member.id, { image: canvas.toDataURL('image/jpeg', 0.87), consent });
      onSaved(avatarUrl);
    } catch (err) {
      setError(err);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return createPortal(
    <Modal
      title={member.avatarUrl ? 'Đổi ảnh đại diện' : 'Thêm ảnh đại diện'}
      width="max-w-md"
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button variant="add" type="submit" form="member-avatar-form" disabled={busy || !ready || (member.isAlive && !consent)}>
            {busy ? <LoadingSpinner variant="inline" label="Đang tải ảnh lên…" /> : 'Lưu ảnh'}
          </Button>
        </>
      }
    >
      <form id="member-avatar-form" onSubmit={submit} aria-busy={busy} className="space-y-4">
        <ErrorBox error={error} />
        <Field label="Chọn ảnh chân dung" hint="JPG, PNG hoặc WebP, tối đa 10 MB">
          <input type="file" accept="image/jpeg,image/png,image/webp" className={inputCls} disabled={busy} onChange={selectImage} />
        </Field>
        {source && (
          <div className="space-y-3">
            <img
              key={source}
              ref={image}
              src={source}
              alt="Khung xem trước ảnh đại diện"
              className="mx-auto h-36 w-36 rounded-full bg-white object-cover"
              style={{ objectPosition: `${position.x}% ${position.y}%` }}
              onLoad={() => setReady(true)}
              onError={() => setError(new Error('Không đọc được ảnh. Vui lòng chọn ảnh khác.'))}
            />
            {ready && Object.entries(position).map(([axis, value]) => (
              <Field key={axis} label={axis === 'x' ? 'Căn theo chiều ngang' : 'Căn theo chiều dọc'}>
                <input type="range" min="0" max="100" value={value} disabled={busy} className="w-full"
                  onChange={(event) => setPosition({ ...position, [axis]: Number(event.target.value) })} />
              </Field>
            ))}
          </div>
        )}
        {member.isAlive && (
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" className="mt-0.5" checked={consent} disabled={busy} onChange={(event) => setConsent(event.target.checked)} />
            <span>Tôi xác nhận {member.fullName} đã đồng ý hiển thị ảnh trong gia phả.</span>
          </label>
        )}
      </form>
    </Modal>,
    document.body,
  );
}
