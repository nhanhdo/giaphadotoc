// Browser API calls stay same-origin so the HttpOnly session cookie works
// with browsers that block third-party cookies.
export const API_BASE = '/api';
export const CALENDAR_API_BASE = `${(import.meta.env.VITE_API_URL || window.location.origin).replace(/\/+$/, '')}/api`;

const OFFLINE_MSG = 'Không kết nối được máy chủ. Vui lòng thử lại sau giây lát.';

async function request(method, url, body, { download = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${API_BASE}${url}`, { method, headers, credentials: 'same-origin', body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    const err = new Error(OFFLINE_MSG);
    err.status = 0;
    throw err;
  }
  if (download && res.ok) {
    const filename = res.headers.get('Content-Disposition')?.match(/filename="?(gia-pha-[0-9TZ-]+\.json)"?(?:;|$)/)?.[1];
    if (!filename || !res.headers.get('Content-Type')?.startsWith('application/json')) {
      throw new Error('Máy chủ chưa trả về tệp sao lưu hợp lệ.');
    }
    return { blob: await res.blob(), filename };
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Token hết hạn / tài khoản bị khóa -> báo App quay về trang đăng nhập
    if (res.status === 401 && url !== '/auth/login') {
      window.dispatchEvent(new Event('giapha:unauthorized'));
    }
    // Lỗi do proxy / máy chủ không phản hồi (không có thông điệp từ API) -> thông báo dễ hiểu thay vì "Lỗi 500"
    const fallback = res.status >= 500 ? OFFLINE_MSG : `Lỗi ${res.status}`;
    const err = new Error(data.error || fallback);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  login: (username, password, remember) => request('POST', '/auth/login', { username, password, remember, session: 'cookie' }),
  logout: () => request('POST', '/auth/logout', {}),
  rotateCalendarToken: () => request('POST', '/auth/calendar-token', {}),
  me: () => request('GET', '/auth/me'),
  changePassword: (currentPassword, newPassword) => request('PATCH', '/auth/password', { currentPassword, newPassword }),

  users: () => request('GET', '/users'),
  createUser: (body) => request('POST', '/users', body),
  deleteUser: (id) => request('DELETE', `/users/${id}`),
  updateUser: (id, body) => request('PATCH', `/users/${id}`, body),
  health: () => request('GET', '/health'),

  backup: () => request('GET', '/backup', undefined, { download: true }),
  backupStatus: (page, kind) => request('GET', `/backup/status${qs({ page, kind })}`),
  saveBackupToCloud: () => request('POST', '/backup/cloud', {}),
  validateBackup: (snapshot) => request('POST', '/backup/validate', snapshot),
  restoreBackup: (snapshot, confirm) => request('POST', '/backup/restore', { snapshot, confirm }),
  downloadCloudBackup: (id) => request('GET', `/backup/cloud/${encodeURIComponent(id)}`, undefined, { download: true }),
  tree: (params = {}) => request('GET', `/tree${qs(params)}`),
  searchMembers: (params) => request('GET', `/members${qs(params)}`),
  member: (id) => request('GET', `/members/${id}`),
  createMember: (data) => request('POST', '/members', data),
  updateMember: (id, data) => request('PATCH', `/members/${id}`, data),
  deleteMember: (id) => request('DELETE', `/members/${id}`),
  addChild: (id, body) => request('POST', `/members/${id}/children`, body),
  addRootParent: (id, body) => request('POST', `/members/${id}/parent`, body),
  saveMemberAvatar: (id, body) => request('PUT', `/members/${id}/avatar`, body),
  addSpouse: (id, body) => request('POST', `/members/${id}/spouses`, body),
  updateMarriage: (id, body) => request('PATCH', `/relationships/marriages/${id}`, body),
  deleteMarriage: (id) => request('DELETE', `/relationships/marriages/${id}`),

  branches: () => request('GET', '/branches'),
  createBranch: (body) => request('POST', '/branches', body),
  deleteBranch: (id) => request('DELETE', `/branches/${id}`),

  suggestions: (status) => request('GET', `/suggestions${qs({ status })}`),
  createSuggestion: (body) => request('POST', '/suggestions', body),
  approveSuggestion: (id, note) => request('POST', `/suggestions/${id}/approve`, { note }),
  rejectSuggestion: (id, note) => request('POST', `/suggestions/${id}/reject`, { note }),

  upcomingMemorials: (days = 30) => request('GET', `/memorials/upcoming${qs({ days })}`),
  kinship: (a, b) => request('GET', `/kinship${qs({ a, b })}`),
};
