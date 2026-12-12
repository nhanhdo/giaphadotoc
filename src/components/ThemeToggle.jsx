import { useEffect, useState } from 'react';
import { Clock3, Monitor, Moon, Sun } from 'lucide-react';

const key = 'giapha.theme';
const modes = {
  system: { label: 'Theo thiết bị', icon: Monitor },
  auto: { label: 'Tự động theo giờ Việt Nam', icon: Clock3 },
  light: { label: 'Sáng', icon: Sun },
  dark: { label: 'Tối', icon: Moon },
};
const vietnamHour = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', hourCycle: 'h23' });

export default function ThemeToggle({ className = 'relative' }) {
  const [mode, setMode] = useState(() => document.documentElement.dataset.themePreference || 'system');

  useEffect(() => {
    const sync = () => setMode(document.documentElement.dataset.themePreference || 'system');
    window.addEventListener('giapha:theme', sync);
    return () => window.removeEventListener('giapha:theme', sync);
  }, []);

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      const hour = mode === 'auto' ? Number(vietnamHour.formatToParts(new Date()).find((part) => part.type === 'hour').value) : 0;
      const dark = mode === 'auto' ? hour < 6 || hour >= 18 : mode === 'system' ? system.matches : mode === 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1b1917' : '#ffffff');
    };

    if (mode === 'system') {
      update();
      system.addEventListener('change', update);
      return () => system.removeEventListener('change', update);
    }
    if (mode === 'auto') {
      let timer;
      const sync = () => {
        clearTimeout(timer);
        update();
        timer = setTimeout(sync, 60_000 - Date.now() % 60_000);
      };
      sync();
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('pageshow', sync);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', sync);
        window.removeEventListener('pageshow', sync);
      };
    }
    update();
  }, [mode]);

  const changeMode = (next) => {
    document.documentElement.dataset.themePreference = next;
    try {
      localStorage.setItem(key, next);
    } catch {
      // Keep the preference in the current tab even when storage is unavailable.
    }
    setMode(next);
    window.dispatchEvent(new Event('giapha:theme'));
  };

  const { icon: Icon, label } = modes[mode];
  return (
    <div className={`theme-toggle grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink hover:bg-paper-dark focus-within:ring-2 focus-within:ring-accent-700 ${className}`}>
      <Icon size={18} aria-hidden="true" />
      <select
        aria-label="Giao diện sáng hoặc tối"
        title={label}
        value={mode}
        onChange={(event) => changeMode(event.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      >
        {Object.entries(modes).map(([value, option]) => (
          <option key={value} value={value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}
