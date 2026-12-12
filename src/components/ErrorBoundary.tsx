import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan saat memuat aplikasi.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#132A24] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E0D5] rounded-2xl p-8">
            <p className="text-xs font-medium text-[#8A631D] mb-2">Kendala Sistem</p>
            <h1 className="font-editorial text-2xl font-semibold text-[#0B2823] mb-3">
              Terjadi Gangguan Memuat Halaman
            </h1>
            <p className="text-sm text-[#4B5E58] leading-relaxed mb-6">
              Silakan muat ulang halaman. Jika kendala terus berlanjut pada koneksi database,
              pastikan akun Anda memiliki izin akses yang sesuai.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0F3D34] text-white text-sm font-medium rounded-lg hover:bg-[#0B2823] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
