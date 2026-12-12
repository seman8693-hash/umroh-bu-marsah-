import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { AssistantChatMessage, sendAssistantChat } from '../services/apiClient';

interface AiAssistantSidebarProps {
  mode: 'website' | 'dashboard';
  albumTitle: string;
  adminToken: string | null;
}

const WEBSITE_PROMPTS = [
  'Ringkas jadwal perjalanan 8–12 Desember 2026',
  'Apa saja isi cerita & foto di album ini?',
  'Siapa travel penyelenggara & pembuat website ini?',
];

const DASHBOARD_PROMPTS = [
  'Buatkan kalimat prakata untuk blok narasi album',
  'Buatkan caption foto dari jadwal Hari ke-2 di Quba',
  'Susunkan ringkasan cerita perjalanan di website ini',
];

export const AiAssistantSidebar: React.FC<AiAssistantSidebarProps> = ({
  mode,
  albumTitle,
  adminToken,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([
    {
      role: 'model',
      text:
        mode === 'dashboard'
          ? `Assalamu'alaikum! Saya Asisten AI khusus untuk isi website "${albumTitle}". Saya hanya menjawab seputar konten website ini serta membantu menyusun narasi, caption, cerita, atau doa untuk album.`
          : `Assalamu'alaikum! Saya Asisten AI khusus untuk website "${albumTitle}". Saya hanya menjawab semua informasi yang ada di dalam website ini: jadwal 8–12 Des 2026, galeri foto & video, cerita, doa keluarga, Aminin Travel, hingga info pembuat website.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length !== 1 || prev[0].role !== 'model') return prev;
      return [
        {
          role: 'model',
          text:
            mode === 'dashboard'
              ? `Assalamu'alaikum! Saya Asisten AI khusus untuk isi website "${albumTitle}". Saya hanya menjawab seputar konten website ini serta membantu menyusun narasi, caption, cerita, atau doa untuk album.`
              : `Assalamu'alaikum! Saya Asisten AI khusus untuk website "${albumTitle}". Saya hanya menjawab semua informasi yang ada di dalam website ini: jadwal 8–12 Des 2026, galeri foto & video, cerita, doa keluarga, Aminin Travel, hingga info pembuat website.`,
        },
      ];
    });
  }, [mode, albumTitle]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    setError(null);
    if (!promptText) setInput('');

    const nextHistory = [...messages, { role: 'user' as const, text }];
    setMessages(nextHistory);
    setSending(true);

    try {
      const { reply } = await sendAssistantChat({
        message: text,
        history: messages,
        mode,
        token: adminToken,
      });
      setMessages([...nextHistory, { role: 'model', text: reply }]);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghubungi Asisten AI. Silakan coba lagi.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      window.setTimeout(() => {
        setCopiedIndex((prev) => (prev === idx ? null : prev));
      }, 2000);
    } catch {
      // Clipboard unsupported
    }
  };

  const handleReset = () => {
    setError(null);
    setMessages([
      {
        role: 'model',
        text:
          mode === 'dashboard'
            ? `Obrolan baru dimulai. Tanyakan apa pun tentang isi website "${albumTitle}" atau minta draf narasi dari data album.`
            : `Obrolan baru dimulai. Saya hanya menjawab semua informasi yang ada di dalam website "${albumTitle}".`,
      },
    ]);
  };

  const suggestions = mode === 'dashboard' ? DASHBOARD_PROMPTS : WEBSITE_PROMPTS;

  return (
    <>
      {/* Side Launcher Button anchored on the right */}
      {!open && (
        <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka Asisten AI di samping"
            className="inline-flex items-center gap-2.5 px-4 py-3 bg-[#0B2823] text-[#FAF8F3] border border-[#C9A45C]/60 rounded-xl shadow-lg hover:bg-[#113730] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#E6C987]" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wide">Asisten AI</span>
          </button>
        </div>
      )}

      {/* Right Side Drawer Panel */}
      {open && (
        <div className="fixed inset-0 z-50 pointer-events-none flex justify-end">
          {/* Subtle click-away backdrop on mobile; unobtrusive on desktop */}
          <div
            className="fixed inset-0 bg-black/30 lg:bg-black/10 pointer-events-auto"
            onClick={() => setOpen(false)}
          />

          <aside
            aria-label="Panel Asisten AI"
            className="relative z-10 pointer-events-auto w-full sm:w-[400px] h-full bg-[#FAF8F3] border-l border-[#E5E0D5] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="h-16 px-5 bg-[#0B2823] text-[#FAF8F3] border-b border-[#C9A45C]/25 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#E6C987] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-editorial text-lg font-semibold leading-tight truncate">
                    Asisten AI Album
                  </p>
                  <p className="text-[11px] text-[#E6C987] truncate">
                    {mode === 'dashboard'
                      ? 'Khusus Konten Website & Narasi'
                      : 'Khusus Informasi di Dalam Website'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  title="Mulai obrolan baru"
                  aria-label="Mulai obrolan baru"
                  className="p-2 rounded-lg text-[#D7E0DC] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup Asisten AI"
                  className="p-2 rounded-lg text-[#D7E0DC] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#0F3D34] text-[#FAF8F3]'
                        : 'bg-white border border-[#E5E0D5] text-[#132A24]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === 'model' && idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.text, idx)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#6B7E77] hover:text-[#0B2823] px-1 cursor-pointer"
                    >
                      {copiedIndex === idx ? (
                        <>
                          <Check className="w-3 h-3 text-[#047857]" />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Salin teks
                        </>
                      )}
                    </button>
                  )}
                </div>
              ))}

              {sending && (
                <div className="flex items-start">
                  <div className="bg-white border border-[#E5E0D5] rounded-2xl px-4 py-3 text-xs text-[#6B7E77]">
                    Sedang menyusun jawaban...
                  </div>
                </div>
              )}

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
                  {error}
                </div>
              )}
            </div>

            {/* Quick Suggestion Prompts */}
            <div className="px-4 py-2.5 border-t border-[#E5E0D5] bg-white space-y-1.5 shrink-0">
              <p className="text-[11px] font-medium text-[#6B7E77]">Contoh pertanyaan cepat:</p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(s)}
                    className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] border border-[#E5E0D5] text-[#132A24] hover:bg-[#EFECE4] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="p-3.5 bg-white border-t border-[#E5E0D5] flex items-end gap-2 shrink-0"
            >
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Tanya jadwal, foto, cerita, doa, travel, atau info di website ini..."
                maxLength={1500}
                className="flex-1 resize-none px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl text-[#132A24] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/25"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Kirim pesan ke Asisten AI"
                className="h-10 w-10 rounded-xl bg-[#0F3D34] text-white flex items-center justify-center hover:bg-[#0B2823] disabled:opacity-50 shrink-0 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
};
