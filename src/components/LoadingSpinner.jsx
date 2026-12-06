import './LoadingSpinner.css';

/** Use aria-busy on the content being loaded, alongside this status message. */
export default function LoadingSpinner({ variant = 'content', label = 'Đang tải nội dung…', className = '' }) {
  return (
    <span className={`loading-spinner loading-spinner--${variant} ${className}`} role="status">
      <span className="loading-spinner__symbol" aria-hidden="true">
        <span className="loading-spinner__arc" />
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 19C8 15.8 7.6 10 12 4c4.4 6 4 11.8 0 15Z" />
          <path d="M12 19C6.2 19.5 3 15.6 2 9c2.9.4 5.2 1.4 7 3.4m3 6.6c5.8.5 9-3.4 10-10-2.9.4-5.2 1.4-7 3.4M5 21h14" />
        </svg>
      </span>
      <span className="loading-spinner__label">{label}</span>
    </span>
  );
}
