import React, { useState } from 'react';

export default function ChangePasswordModal({ isOpen, onClose, onSubmit, onShowToast }) {
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const notify = (msg) => (onShowToast ? onShowToast(msg) : alert(msg));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPw.length < 8) {
      notify('Password baru minimal 8 karakter.');
      return;
    }
    if (newPw !== confirmPw) {
      notify('Konfirmasi password tidak cocok.');
      return;
    }
    setIsSaving(true);
    try {
      await onSubmit(oldPw, newPw);
      setOldPw('');
      setNewPw('');
      setConfirmPw('');
      onClose();
    } catch {
      // Error sudah ditampilkan via toast di App; biarkan modal terbuka agar bisa retry.
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop open" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="chgPwTitle">
      <div className="modal-card" style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h3 id="chgPwTitle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>🔐 Ganti Kata Sandi</span>
          </h3>
          <button type="button" className="btn btn-outline btn-icon" onClick={onClose} aria-label="Tutup modal ganti kata sandi">
            <svg style={{ width: 16, height: 16 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="oldPwInput">Kata Sandi Lama:</label>
              <input
                id="oldPwInput"
                type="password"
                className="form-input"
                value={oldPw}
                onChange={(e) => setOldPw(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="newPwInput">Kata Sandi Baru (min. 8 karakter):</label>
              <input
                id="newPwInput"
                type="password"
                className="form-input"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="confirmPwInput">Konfirmasi Kata Sandi Baru:</label>
              <input
                id="confirmPwInput"
                type="password"
                className="form-input"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isSaving}>
              {isSaving ? 'Menyimpan...' : '💾 Simpan Password Baru'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
