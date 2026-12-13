import React, { useEffect, useRef, useState } from 'react';
import {
  Tv,
  Mic,
  Radio,
  Music,
  Subtitles,
  Play,
  Square,
  Download,
  Plus,
  Video,
  Upload,
} from 'lucide-react';
import { ModuleGuide } from '../components/ModuleGuide.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { StudioProjectItem } from '../types/ecosystem.ts';

type SubTab = 'broadcast' | 'vod' | 'audio' | 'subtitle';

export const TelevisionHub: React.FC = () => {
  const { firebaseUser, authFetch } = useAuth();
  const [subTab, setSubTab] = useState<SubTab>('broadcast');
  const [streamUrl, setStreamUrl] = useState('');
  const [localVideoUrl, setLocalVideoUrl] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Real Audio / Podcast / Voice-Over Recorder
  const [recording, setRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [audioTitle, setAudioTitle] = useState('Podcast GJTV Studio');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Subtitle Editor
  const [subtitles, setSubtitles] = useState<Array<{ start: string; end: string; text: string }>>([
    { start: '00:00:01,000', end: '00:00:04,500', text: 'Selamat datang di GJTV TELEVISIÓN HD.' },
    { start: '00:00:05,000', end: '00:00:09,000', text: 'One World. One Vision. Unlimited Creativity.' },
  ]);

  // EPG / VOD Schedule saved in PostgreSQL
  const [programs, setPrograms] = useState<StudioProjectItem[]>([]);
  const [showAddProgram, setShowAddProgram] = useState(false);
  const [progTitle, setProgTitle] = useState('');
  const [progSlot, setProgSlot] = useState('19:00 WIB');
  const [progCategory, setProgCategory] = useState('GJTV LIVE');

  const loadPrograms = async () => {
    const res = await authFetch('/api/projects?module=broadcast');
    if (res.ok) {
      const data = await res.json();
      setPrograms(data.projects || []);
    }
  };

  useEffect(() => {
    loadPrograms();
    return () => {
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleStudioCamera = async () => {
    if (cameraActive) {
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
      if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
      setCameraActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      cameraStreamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      alert('Kamera/mikrofon tidak diizinkan oleh peramban. Unggah video lokal atau masukkan URL stream MP4/WebM resmi Anda.');
    }
  };

  const handleLocalVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalVideoUrl(URL.createObjectURL(file));
  };

  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setRecordedAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      alert('Izin mikrofon diperlukan untuk merekam Audio / Podcast / Voice Over.');
    }
  };

  const stopAudioRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const downloadSrt = () => {
    const srt = subtitles
      .map((s, idx) => `${idx + 1}\n${s.start} --> ${s.end}\n${s.text}\n`)
      .join('\n');
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gjtv-subtitles.srt';
    a.click();
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const res = await authFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        module: 'broadcast',
        title: progTitle,
        category: progCategory,
        summary: `Jadwal Siaran: ${progSlot}`,
        dataJson: { slot: progSlot, streamUrl },
      }),
    });
    if (res.ok) {
      setProgTitle('');
      setShowAddProgram(false);
      loadPrograms();
    }
  };

  return (
    <div className="space-y-6">
      <ModuleGuide
        title="GJTV TELEVISION — LIVE, VOD, AUDIO & SUBTITLE STUDIO"
        subtitle="Pusat kendali siaran GJTV LIVE, Video On Demand, Music & Podcast Recorder, Voice Over Studio, dan Subtitle Editor SRT."
        stepsId={[
          'Pilih sumber siaran asli: aktifkan Kamera Studio Langsung, unggah video lokal MP4/WebM, atau masukkan URL stream resmi.',
          'Gunakan tab Audio & Podcast Studio untuk merekam suara asli via mikrofon dengan hasil unduhan WebM.',
          'Gunakan Subtitle Editor untuk menyusun teks takarir dan ekspor berkas .SRT siap siar.',
        ]}
        stepsEn={[
          'Connect a real broadcast source: local Studio Camera feed, uploaded MP4/WebM media, or official stream URL.',
          'Use the Audio & Podcast tab to record live voice-overs and download studio audio.',
          'Author multi-line captions in the Subtitle Editor and export standard .SRT files.',
        ]}
        onCreateClick={() => setShowAddProgram((v) => !v)}
        createLabel="Tambah Program Siaran"
      />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'broadcast', label: 'GJTV LIVE & Master Control', icon: Tv },
          { id: 'vod', label: 'Video On Demand & Jadwal', icon: Video },
          { id: 'audio', label: 'Music, Podcast & Voice Over', icon: Mic },
          { id: 'subtitle', label: 'Subtitle Editor (.SRT)', icon: Subtitles },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id as SubTab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                subTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#0B1A33] text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {showAddProgram && (
        <form
          onSubmit={handleSaveProgram}
          className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nama Program</label>
            <input
              value={progTitle}
              onChange={(e) => setProgTitle(e.target.value)}
              required
              placeholder="GJTV Primetime Nusantara"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Jam Tayang</label>
            <input
              value={progSlot}
              onChange={(e) => setProgSlot(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Kanal</label>
            <select
              value={progCategory}
              onChange={(e) => setProgCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="GJTV LIVE">GJTV LIVE</option>
              <option value="GJTV VOD">GJTV VOD</option>
              <option value="GJTV MUSIC">GJTV MUSIC</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Simpan Program
          </button>
        </form>
      )}

      {subTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
            <div className="aspect-video bg-black relative flex items-center justify-center">
              {cameraActive ? (
                <video
                  ref={liveVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : localVideoUrl || streamUrl ? (
                <video
                  src={localVideoUrl || streamUrl}
                  controls
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <Radio className="w-10 h-10 text-blue-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">
                    Master Control Monitor Siap (Tidak Ada Siaran Palsu)
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Hubungkan kamera studio Anda, unggah video produksi MP4/WebM, atau masukkan URL siaran resmi untuk memulai pemutaran nyata.
                  </p>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-800 flex flex-wrap items-center gap-3">
              <button
                onClick={toggleStudioCamera}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer ${
                  cameraActive
                    ? 'bg-rose-600 text-white'
                    : 'bg-blue-600 text-white hover:bg-blue-500'
                }`}
              >
                <Video className="w-4 h-4" />
                {cameraActive ? 'Matikan Kamera Studio' : 'Aktifkan Kamera Studio'}
              </button>

              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 cursor-pointer hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                Putar Video Lokal
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleLocalVideoUpload}
                  className="hidden"
                />
              </label>

              <input
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="Tempel URL Video MP4/WebM resmi..."
                className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h3 className="text-sm font-bold font-display text-white">
              Daftar Program & Kanal Terjadwal
            </h3>
            {programs.length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada program terjadwal. Klik &ldquo;Tambah Program Siaran&rdquo; untuk menyusun jadwal siaran GJTV Anda.
              </p>
            ) : (
              <div className="space-y-2">
                {programs.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-3 text-xs space-y-1"
                  >
                    <p className="font-semibold text-white">{p.title}</p>
                    <p className="text-slate-400">
                      {p.category} · {p.summary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'vod' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <h3 className="text-base font-bold font-display text-white">
            Video On Demand (VOD) — Arsip Tayangan GJTV
          </h3>
          {programs.length === 0 ? (
            <p className="text-xs text-slate-400">
              Tambahkan program atau unggah video melalui Master Control untuk mempublikasikan katalog VOD.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {programs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2"
                >
                  <p className="text-xs text-emerald-400 font-semibold">{p.category}</p>
                  <h4 className="text-sm font-bold text-white">{p.title}</h4>
                  <p className="text-xs text-slate-400">{p.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'audio' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Music className="w-5 h-5 text-emerald-400" />
            Music, Podcast & Voice Over Recording Studio
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="space-y-3">
              <label className="block text-xs text-slate-400">Judul Rekaman</label>
              <input
                value={audioTitle}
                onChange={(e) => setAudioTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <div className="flex gap-3">
                {!recording ? (
                  <button
                    onClick={startAudioRecording}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <Play className="w-4 h-4" /> Mulai Rekam Mikrofon
                  </button>
                ) : (
                  <button
                    onClick={stopAudioRecording}
                    className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <Square className="w-4 h-4" /> Hentikan Rekaman
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-3">
              <p className="text-xs text-slate-300 font-semibold">Hasil Rekaman Studio</p>
              {recordedAudioUrl ? (
                <>
                  <audio src={recordedAudioUrl} controls className="w-full" />
                  <a
                    href={recordedAudioUrl}
                    download={`${audioTitle.toLowerCase().replace(/\s+/g, '-')}.webm`}
                    className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh Audio Studio (.webm)
                  </a>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Belum ada rekaman. Tekan &ldquo;Mulai Rekam Mikrofon&rdquo; untuk merekam podcast, jingle musik, atau narasi voice over.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'subtitle' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold font-display text-white">
              Editor Subtitle Penyiaran (.SRT)
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  setSubtitles((prev) => [
                    ...prev,
                    { start: '00:00:10,000', end: '00:00:14,000', text: 'Baris subtitle baru...' },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Baris
              </button>
              <button
                onClick={downloadSrt}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Ekspor .SRT
              </button>
            </div>
          </div>
          <div className="space-y-2">
            {subtitles.map((sub, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={sub.start}
                  onChange={(e) => {
                    const next = [...subtitles];
                    next[i].start = e.target.value;
                    setSubtitles(next);
                  }}
                  className="sm:col-span-3 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono-tabular text-xs text-white"
                />
                <input
                  value={sub.end}
                  onChange={(e) => {
                    const next = [...subtitles];
                    next[i].end = e.target.value;
                    setSubtitles(next);
                  }}
                  className="sm:col-span-3 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono-tabular text-xs text-white"
                />
                <input
                  value={sub.text}
                  onChange={(e) => {
                    const next = [...subtitles];
                    next[i].text = e.target.value;
                    setSubtitles(next);
                  }}
                  className="sm:col-span-6 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
