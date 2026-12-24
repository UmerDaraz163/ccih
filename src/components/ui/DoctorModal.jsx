import { useEffect } from 'react';
import './DoctorModal.css';

export default function DoctorModal({ open, doctor, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !doctor) return null;

  return (
    <div
      className="doc-modal__overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Doctor details: ${doctor.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="doc-modal__panel card">
        <button type="button" className="doc-modal__close" onClick={() => onClose?.()} aria-label="Close">
          ×
        </button>

        <div className="doc-modal__head">
          <div className="doc-modal__avatar">
            {doctor.photo ? (
              <img className="doc-modal__avatar-img" src={doctor.photo} alt={doctor.name} loading="lazy" />
            ) : (
              '👨‍⚕️'
            )}
          </div>
          <div>
            <h3 className="doc-modal__name">{doctor.name}</h3>
            <p className="doc-modal__spec">{doctor.spec || '—'}</p>
            <p className="doc-modal__branch">{doctor.branch || '—'}</p>
          </div>
        </div>

        <div className="doc-modal__grid">
          <div className="doc-modal__item">
            <strong>OPD Days</strong>
            <span>{doctor.opdDays || '—'}</span>
          </div>
          <div className="doc-modal__item">
            <strong>Time</strong>
            <span>{doctor.time || '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
