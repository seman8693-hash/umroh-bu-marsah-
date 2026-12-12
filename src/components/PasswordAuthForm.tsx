import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface PasswordAuthFormProps {
  hasPasswordConfigured: boolean;
  signingIn: boolean;
  authError: string | null;
  onLogin: (password: string) => Promise<void>;
  onSetupInitialPassword: (password: string) => Promise<void>;
}

export const PasswordAuthForm: React.FC<PasswordAuthFormProps> = ({
  hasPasswordConfigured,
  signingIn,
  authError,
  onLogin,
  onSetupInitialPassword,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const displayError = localError || authError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!hasPasswordConfigured) {
      if (password.length < 6) {
        setLocalError('Password admin minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Konfirmasi password tidak cocok.');
        return;
      }
      await onSetupInitialPassword(password);
      return;
    }

    await onLogin(password);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!hasPasswordConfigured && (
        <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] leading-relaxed">
          <p className="font-semibold mb-1 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            Atur Password Admin Pertama Kali
          </p>
          <p>
            Password admin belum ditetapkan. Buat password rahasia khusus admin di bawah ini—hanya
            pengelola yang memiliki password ini yang dapat masuk ke dashboard.
          </p>
        </div>
      )}

      {displayError && (
        <div className="px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
          {displayError}
        </div>
      )}

      <div>
        <label htmlFor="admin-password" className="block text-xs font-medium text-[#4B5E58] mb-1.5">
          {hasPasswordConfigured ? 'Password Admin' : 'Password Admin Baru'}
        </label>
        <div className="relative">
          <input
            id="admin-password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={hasPasswordConfigured ? 1 : 6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={hasPasswordConfigured ? 'Masukkan password admin' : 'Minimal 6 karakter'}
            className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-[#E5E0D5] rounded-lg text-[#132A24] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/25"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7E77] hover:text-[#0B2823] cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!hasPasswordConfigured && (
        <div>
          <label
            htmlFor="admin-password-confirm"
            className="block text-xs font-medium text-[#4B5E58] mb-1.5"
          >
            Ulangi Password Admin
          </label>
          <input
            id="admin-password-confirm"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ketik ulang password"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E0D5] rounded-lg text-[#132A24] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/25"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={signingIn}
        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0F3D34] text-white text-sm font-semibold rounded-lg hover:bg-[#0B2823] disabled:opacity-60 transition-colors cursor-pointer"
      >
        {hasPasswordConfigured ? (
          <Lock className="w-4 h-4" aria-hidden="true" />
        ) : (
          <KeyRound className="w-4 h-4" aria-hidden="true" />
        )}
        {signingIn
          ? 'Memeriksa...'
          : hasPasswordConfigured
          ? 'Masuk Dashboard Admin'
          : 'Simpan Password & Masuk'}
      </button>

      {hasPasswordConfigured && (
        <p className="text-[11px] text-[#6B7E77] leading-relaxed">
          Gunakan password admin yang telah ditetapkan atau atur melalui variabel{' '}
          <span className="font-mono">ADMIN_PASSWORD</span> di menu Settings → Secrets.
        </p>
      )}
    </form>
  );
};
