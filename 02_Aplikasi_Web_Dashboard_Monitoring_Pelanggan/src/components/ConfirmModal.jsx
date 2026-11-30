import React, { useEffect } from 'react';

export default function ConfirmModal({ confirmState, onConfirm, onCancel }) {
  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState, onCancel]);

  if (!confirmState) return null;

  return (
    <div
      className="modal-backdrop open"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirmModalTitle"
    >
      <div className="modal-card" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3 id="confirmModalTitle">
            {confirmState.danger ? '⚠️ ' : '❓ '}{confirmState.title}
          </h3>
        </div>
        <div className="modal-body">
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{confirmState.message}</p>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
            Batal
          </button>
          <button
            type="button"
            className={`btn btn-sm ${confirmState.danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmState.confirmLabel || 'Ya, Lanjutkan'}
          </button>
        </div>
      </div>
    </div>
  );
}
