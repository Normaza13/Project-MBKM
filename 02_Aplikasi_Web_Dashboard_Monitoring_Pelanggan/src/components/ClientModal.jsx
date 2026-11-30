import React, { useState, useEffect } from 'react';
import { getContractFee } from '../services/dataScience.js';

const DEFAULT_FORM = {
  name: '',
  pic: '',
  phone: '',
  product: 'Zahir Accounting 6 Enterprise',
  type: 'USB Dongle',
  serial: '',
  dongle: '',
  customerCareExpiry: '2027-09-18',
  fee: ''
};

export default function ClientModal({ isOpen, onClose, onSaveClient, initialData = null, onShowToast }) {
  const isEdit = Boolean(initialData);
  const [formData, setFormData] = useState(DEFAULT_FORM);

  useEffect(() => {
    if (isOpen && initialData) {
      setFormData({
        name: initialData.name || '',
        pic: initialData.pic && initialData.pic !== 'PIC Operasional' ? initialData.pic : (initialData.pic || ''),
        phone: initialData.phone && initialData.phone !== '-' ? initialData.phone : '',
        product: initialData.product || DEFAULT_FORM.product,
        type: initialData.type || DEFAULT_FORM.type,
        serial: initialData.serial || '',
        dongle: initialData.dongle || '',
        customerCareExpiry: /^\d{4}-\d{2}-\d{2}$/.test(String(initialData.customerCareExpiry || ''))
          ? initialData.customerCareExpiry
          : DEFAULT_FORM.customerCareExpiry,
        fee: getContractFee(initialData.fee) ?? ''
      });
    } else if (isOpen) {
      setFormData(DEFAULT_FORM);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      if (onShowToast) onShowToast('Nama perusahaan wajib diisi!');
      else alert('Nama perusahaan wajib diisi!');
      return;
    }
    if (String(formData.fee).trim() && getContractFee(formData.fee) === null) {
      onShowToast?.('Biaya kontrak harus berupa angka nol atau positif.');
      return;
    }
    const payload = {
      name: formData.name.trim(),
      pic: formData.pic.trim() || (isEdit ? initialData.pic : 'PIC Operasional'),
      phone: formData.phone.trim() || (isEdit ? initialData.phone : '-'),
      product: formData.product,
      type: formData.type,
      serial: formData.serial.trim() || (isEdit ? initialData.serial : 'ZH6-GEN-001'),
      dongle: formData.dongle.trim() || (isEdit ? initialData.dongle : 'DGL-GEN-01'),
      customerCareExpiry: formData.customerCareExpiry,
      fee: getContractFee(formData.fee)
    };
    if (isEdit) {
      onSaveClient(initialData.id, payload);
    } else {
      onSaveClient({
        ...payload,
        customerCare: true,
        modules: ['Buku Kas', 'Persediaan', 'Buku Besar']
      });
    }
  };

  return (
    <div className="modal-backdrop open" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="modalClientFormTitle">
      <div className="modal-card">
        <div className="modal-header">
          <h3 id="modalClientFormTitle">{isEdit ? '✏️ Edit Data Klien' : 'Daftarkan Klien Baru'}</h3>
          <button className="btn btn-outline btn-icon" onClick={onClose} aria-label="Tutup form klien">
            <svg style={{ width: 16, height: 16 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label" htmlFor="formClientName">Nama Perusahaan / Usaha</label>
              <input
                type="text"
                className="form-input"
                id="formClientName"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Contoh: PT Surya Cemerlang Abadi"
                required
              />
            </div>
            <div className="form-row-2col">
              <div className="form-group">
                <label className="form-label" htmlFor="formClientPic">Nama PIC</label>
                <input
                  type="text"
                  className="form-input"
                  id="formClientPic"
                  value={formData.pic}
                  onChange={(e) => setFormData({ ...formData, pic: e.target.value })}
                  placeholder="Nama kontak"
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="formClientPhone">Nomor WhatsApp</label>
                <input
                  type="text"
                  className="form-input"
                  id="formClientPhone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Contoh: 6281100000001"
                />
              </div>
            </div>
            <div className="form-row-2col">
              <div className="form-group">
                <label className="form-label" htmlFor="formClientProduct">Produk Zahir</label>
                <select
                  className="select-input"
                  id="formClientProduct"
                  style={{ width: '100%' }}
                  value={formData.product}
                  onChange={(e) => setFormData({ ...formData, product: e.target.value })}
                >
                  <option value="Zahir Accounting 6 Enterprise">Zahir Accounting 6 Enterprise</option>
                  <option value="Zahir Accounting 6 Standard">Zahir Accounting 6 Standard</option>
                  <option value="Zahir Accounting 6 Small Business">Zahir Accounting 6 Small Business</option>
                  <option value="Zahir Accounting 6 Personal">Zahir Accounting 6 Personal</option>
                  <option value="Zahir Online Professional">Zahir Online Professional</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="formClientType">Tipe Kunci</label>
                <select
                  className="select-input"
                  id="formClientType"
                  style={{ width: '100%' }}
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                >
                  <option value="USB Dongle">USB Dongle (HASP)</option>
                  <option value="Cloud Softkey">Cloud Softkey</option>
                </select>
              </div>
            </div>
            <div className="form-row-2col">
              <div className="form-group">
                <label className="form-label" htmlFor="formClientSerial">Nomor Seri (Serial)</label>
                <input
                  type="text"
                  className="form-input"
                  id="formClientSerial"
                  value={formData.serial}
                  onChange={(e) => setFormData({ ...formData, serial: e.target.value })}
                  placeholder="Contoh: ZH6-ENT-9921-A8B"
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="formClientDongle">ID Dongle Hardware</label>
                <input
                  type="text"
                  className="form-input"
                  id="formClientDongle"
                  value={formData.dongle}
                  onChange={(e) => setFormData({ ...formData, dongle: e.target.value })}
                  placeholder="Contoh: DGL-9821-JKT"
                />
              </div>
            </div>
            <div className="form-row-2col">
              <div className="form-group">
                <label className="form-label" htmlFor="formClientCcExpiry">Jatuh Tempo Customer Care</label>
                <input
                  type="date"
                  className="form-input"
                  id="formClientCcExpiry"
                  value={formData.customerCareExpiry}
                  onChange={(e) => setFormData({ ...formData, customerCareExpiry: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="formClientFee">Biaya Kontrak / Tahun (Rp)</label>
                <input
                  type="number"
                  className="form-input"
                  id="formClientFee"
                  min="0"
                  step="any"
                  value={formData.fee}
                  onChange={(e) => setFormData({ ...formData, fee: e.target.value })}
                  placeholder="Contoh: 3500000"
                />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} aria-label="Batal simpan klien">
              Batal
            </button>
            <button type="submit" className="btn btn-primary" aria-label="Konfirmasi simpan data klien">
              {isEdit ? '💾 Simpan Perubahan' : 'Simpan Klien'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
