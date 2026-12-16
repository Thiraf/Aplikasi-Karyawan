import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { SelectField, Switch, TextField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { api, errorMessage } from '../../lib/api';
import type { Employee, Role } from '../../lib/types';

interface FormState {
  employeeCode: string;
  fullName: string;
  email: string;
  password: string;
  phone: string;
  department: string;
  position: string;
  joinDate: string;
  role: Role;
  isActive: boolean;
}

const EMPTY: FormState = {
  employeeCode: '', fullName: '', email: '', password: '', phone: '', department: '', position: '', joinDate: '', role: 'EMPLOYEE', isActive: true,
};

interface Props {
  open: boolean;
  employee: Employee | null; // null = tambah baru
  isSelf: boolean;
  onClose: () => void;
  onSaved: (employee: Employee, created: boolean) => void;
}

function validate(f: FormState, isNew: boolean) {
  const e: Partial<Record<keyof FormState, string>> = {};
  if (!f.employeeCode.trim()) e.employeeCode = 'NIK wajib diisi';
  else if (!/^[A-Za-z0-9-]+$/.test(f.employeeCode.trim())) e.employeeCode = 'Hanya huruf, angka, dan tanda -';
  if (!f.fullName.trim()) e.fullName = 'Nama lengkap wajib diisi';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Format email tidak valid';
  if (isNew && f.password.length < 8) e.password = 'Password minimal 8 karakter';
  if (!isNew && f.password && f.password.length < 8) e.password = 'Password minimal 8 karakter';
  if (f.phone && !/^[0-9+\-\s]{6,20}$/.test(f.phone)) e.phone = 'Nomor telepon tidak valid';
  return e;
}

export function EmployeeFormModal({ open, employee, isSelf, onClose, onSaved }: Props) {
  const isNew = !employee;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError(null);
    setForm(
      employee
        ? {
            employeeCode: employee.employeeCode,
            fullName: employee.fullName,
            email: employee.email,
            password: '',
            phone: employee.phone ?? '',
            department: employee.department ?? '',
            position: employee.position ?? '',
            joinDate: employee.joinDate ?? '',
            role: employee.role,
            isActive: employee.isActive,
          }
        : EMPTY,
    );
  }, [open, employee]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const v = validate(form, isNew);
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setServerError(null);
    const payload: Record<string, unknown> = {
      employeeCode: form.employeeCode.trim(),
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      department: form.department.trim(),
      position: form.position.trim(),
      joinDate: form.joinDate,
      role: form.role,
      isActive: form.isActive,
    };
    if (form.password) payload.password = form.password;
    try {
      const { data } = isNew
        ? await api.post<Employee>('/employees', payload)
        : await api.patch<Employee>(`/employees/${employee!.id}`, payload);
      onSaved(data, isNew);
    } catch (err) {
      setServerError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isNew ? 'Tambah Karyawan' : 'Ubah Data Karyawan'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Batal</Button>
          <Button type="submit" form="employee-form" loading={saving}>{isNew ? 'Simpan Karyawan' : 'Simpan Perubahan'}</Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={onSubmit} noValidate>
        {serverError && <div className="alert alert-error"><Icon name="alert" size={18} /> {serverError}</div>}

        <p className="form-section">Data karyawan</p>
        <div className="form-grid">
          <TextField label="NIK" required placeholder="EMP-0001" value={form.employeeCode} error={errors.employeeCode} onChange={(e) => set('employeeCode', e.target.value.toUpperCase())} maxLength={20} />
          <TextField label="Nama lengkap" required value={form.fullName} error={errors.fullName} onChange={(e) => set('fullName', e.target.value)} maxLength={100} />
          <TextField label="Departemen" placeholder="Contoh: IT" value={form.department} onChange={(e) => set('department', e.target.value)} maxLength={100} />
          <TextField label="Jabatan" placeholder="Contoh: Staff" value={form.position} onChange={(e) => set('position', e.target.value)} maxLength={100} />
          <TextField label="No. telepon" type="tel" placeholder="08xxxxxxxxxx" value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} />
          <TextField label="Tanggal bergabung" type="date" value={form.joinDate} onChange={(e) => set('joinDate', e.target.value)} />
        </div>

        <p className="form-section">Akun login</p>
        <div className="form-grid">
          <TextField label="Email" type="email" required value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} maxLength={100} autoComplete="off" />
          <TextField
            label={isNew ? 'Password awal' : 'Reset password'}
            type="password"
            required={isNew}
            value={form.password}
            error={errors.password}
            hint={isNew ? 'Minimal 8 karakter' : 'Kosongkan jika tidak ingin mengubah'}
            onChange={(e) => set('password', e.target.value)}
            autoComplete="new-password"
          />
          <SelectField label="Hak akses" value={form.role} onChange={(e) => set('role', e.target.value as Role)} disabled={isSelf} hint={isSelf ? 'Tidak dapat mengubah hak akses sendiri' : undefined}>
            <option value="EMPLOYEE">Karyawan</option>
            <option value="ADMIN">Admin HRD</option>
          </SelectField>
          <div className="field">
            <span className="field-label">Status</span>
            {isSelf ? (
              <p className="field-msg">Akun Anda sendiri selalu aktif</p>
            ) : (
              <Switch checked={form.isActive} onChange={(v) => set('isActive', v)} label={form.isActive ? 'Aktif — dapat login' : 'Nonaktif — tidak dapat login'} />
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
