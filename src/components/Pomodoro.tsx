'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { formatTime, secondsToMinutes } from '@/lib/time';
import { getStorageItem, setStorageItem } from '@/lib/storage';
import {
  getTodayStats,
  updateTodayStats,
  getLast7DaysStats,
  resetAllStats,
  getTodayKey,
  type DailyStats,
} from '@/lib/stats';

type Mode = 'focus' | 'break';

interface Settings {
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  autoStart: boolean;
}

const FOCUS_DURATION_MS = 25 * 60 * 1000; // 25 dakika
const BREAK_DURATION_MS = 5 * 60 * 1000; // 5 dakika
const TICK_INTERVAL_MS = 250; // 250ms tick

export default function Pomodoro() {
  const [mode, setMode] = useState<Mode>('focus');
  const [isRunning, setIsRunning] = useState(false);
  const [remainingMs, setRemainingMs] = useState(FOCUS_DURATION_MS);
  const [endTime, setEndTime] = useState<number | null>(null);
  
  // Default değerlerle başlat (hydration hatasını önlemek için)
  const [settings, setSettings] = useState<Settings>({
    soundEnabled: true,
    notificationsEnabled: false,
    autoStart: false,
  });
  
  const [todayStats, setTodayStats] = useState<DailyStats>({
    focusSeconds: 0,
    breakSeconds: 0,
    pomodorosCompleted: 0,
  });
  
  const [last7Days, setLast7Days] = useState<Array<{ date: string; stats: DailyStats }>>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [isMounted, setIsMounted] = useState(false);
  const [todayKey, setTodayKey] = useState<string>('');

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastTickTimeRef = useRef<number>(Date.now());
  const lastStatsUpdateRef = useRef<number>(Date.now());

  // Client-side hydration: localStorage'dan verileri yükle
  useEffect(() => {
    setIsMounted(true);
    
    // Bugünün tarih anahtarını set et (hydration hatasını önlemek için)
    setTodayKey(getTodayKey());
    
    // Settings yükle
    const savedSettings = getStorageItem<Settings>('pomodoro-settings', {
      soundEnabled: true,
      notificationsEnabled: false,
      autoStart: false,
    });
    setSettings(savedSettings);
    
    // İstatistikleri yükle
    setTodayStats(getTodayStats());
    setLast7Days(getLast7DaysStats());
    
    // Notification permission kontrolü
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // İstatistikleri güncelle
  const updateStats = useCallback((deltaSeconds: number, currentMode: Mode) => {
    const today = getTodayStats();
    if (currentMode === 'focus') {
      updateTodayStats({ focusSeconds: today.focusSeconds + deltaSeconds });
    } else {
      updateTodayStats({ breakSeconds: today.breakSeconds + deltaSeconds });
    }
    setTodayStats(getTodayStats());
    setLast7Days(getLast7DaysStats());
  }, []);

  // Beep sesi çal
  const playBeep = useCallback(() => {
    if (!settings.soundEnabled) return;

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 440; // A4 notası
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);
    } catch (error) {
      console.warn('Failed to play beep:', error);
    }
  }, [settings.soundEnabled]);

  // Desktop notification gönder
  const sendNotification = useCallback((title: string, body: string) => {
    if (!settings.notificationsEnabled || notificationPermission !== 'granted') {
      return;
    }

    try {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        tag: 'pomodoro',
      });
    } catch (error) {
      console.warn('Failed to send notification:', error);
    }
  }, [settings.notificationsEnabled, notificationPermission]);

  // Notification permission iste
  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Bu tarayıcı bildirimleri desteklemiyor.');
      return;
    }

    if (Notification.permission === 'granted') {
      setNotificationPermission('granted');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        setSettings((prev) => ({ ...prev, notificationsEnabled: true }));
      } else {
        alert('Bildirim izni reddedildi. Ayarlardan tekrar açabilirsiniz.');
      }
    } catch (error) {
      console.warn('Failed to request notification permission:', error);
    }
  }, []);

  // Timer tick
  useEffect(() => {
    if (!isRunning || endTime === null) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, endTime - now);
      setRemainingMs(remaining);

      // İstatistik güncelleme (her tick'te delta hesapla)
      const deltaSeconds = (now - lastStatsUpdateRef.current) / 1000;
      if (deltaSeconds >= 1) {
        updateStats(Math.floor(deltaSeconds), mode);
        lastStatsUpdateRef.current = now;
      }

      // Süre bitti
      if (remaining === 0) {
        setIsRunning(false);
        setEndTime(null);
        playBeep();

        // Focus modu bitince pomodoro sayısını artır
        if (mode === 'focus') {
          const today = getTodayStats();
          updateTodayStats({ pomodorosCompleted: today.pomodorosCompleted + 1 });
          setTodayStats(getTodayStats());
          sendNotification('Pomodoro Tamamlandı! 🎉', '25 dakikalık odaklanma süreniz bitti. Mola zamanı!');
        } else {
          sendNotification('Mola Bitti! ⏰', '5 dakikalık molanız bitti. Tekrar odaklanmaya hazır mısınız?');
        }

        // Mod değiştir
        const nextMode: Mode = mode === 'focus' ? 'break' : 'focus';
        setMode(nextMode);
        setRemainingMs(nextMode === 'focus' ? FOCUS_DURATION_MS : BREAK_DURATION_MS);

        // Auto-start açıksa otomatik başlat
        if (settings.autoStart) {
          setTimeout(() => {
            const newEndTime = Date.now() + (nextMode === 'focus' ? FOCUS_DURATION_MS : BREAK_DURATION_MS);
            setEndTime(newEndTime);
            setIsRunning(true);
            lastTickTimeRef.current = Date.now();
            lastStatsUpdateRef.current = Date.now();
          }, 100);
        }
      }
    }, TICK_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning, endTime, mode, settings.autoStart, playBeep, sendNotification, updateStats]);

  // Start
  const handleStart = useCallback(() => {
    const newEndTime = Date.now() + remainingMs;
    setEndTime(newEndTime);
    setIsRunning(true);
    lastTickTimeRef.current = Date.now();
    lastStatsUpdateRef.current = Date.now();
  }, [remainingMs]);

  // Pause
  const handlePause = useCallback(() => {
    setIsRunning(false);
    setEndTime(null);
  }, []);

  // Reset
  const handleReset = useCallback(() => {
    setIsRunning(false);
    setEndTime(null);
    const defaultMs = mode === 'focus' ? FOCUS_DURATION_MS : BREAK_DURATION_MS;
    setRemainingMs(defaultMs);
    lastTickTimeRef.current = Date.now();
    lastStatsUpdateRef.current = Date.now();
  }, [mode]);

  // Skip
  const handleSkip = useCallback(() => {
    setIsRunning(false);
    setEndTime(null);
    const nextMode: Mode = mode === 'focus' ? 'break' : 'focus';
    setMode(nextMode);
    setRemainingMs(nextMode === 'focus' ? FOCUS_DURATION_MS : BREAK_DURATION_MS);
    lastTickTimeRef.current = Date.now();
    lastStatsUpdateRef.current = Date.now();
  }, [mode]);

  // Settings güncelleme
  const updateSettings = useCallback((updates: Partial<Settings>) => {
    const newSettings = { ...settings, ...updates };
    setSettings(newSettings);
    setStorageItem('pomodoro-settings', newSettings);
  }, [settings]);

  // İstatistikleri sıfırla
  const handleResetStats = useCallback(() => {
    if (confirm('Tüm istatistikleri sıfırlamak istediğinize emin misiniz?')) {
      resetAllStats();
      setTodayStats(getTodayStats());
      setLast7Days(getLast7DaysStats());
    }
  }, []);

  const modeLabel = mode === 'focus' ? 'Odaklanma' : 'Mola';
  const modeEmoji = mode === 'focus' ? '🎯' : '☕';
  const modeColor = mode === 'focus' ? 'text-red-500' : 'text-green-500';
  const modeGradient = mode === 'focus' 
    ? 'from-red-500 via-pink-500 to-rose-500' 
    : 'from-green-500 via-emerald-500 to-teal-500';
  const modeBgGradient = mode === 'focus'
    ? 'from-red-50 via-rose-50 to-pink-50'
    : 'from-green-50 via-emerald-50 to-teal-50';
  
  // Progress hesaplama (circular progress için)
  const totalDuration = mode === 'focus' ? FOCUS_DURATION_MS : BREAK_DURATION_MS;
  const progress = ((totalDuration - remainingMs) / totalDuration) * 100;
  const circumference = 2 * Math.PI * 120; // radius = 120
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 py-8 px-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse-glow"></div>
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse-glow" style={{ animationDelay: '1s' }}></div>
        <div className="absolute bottom-0 left-1/2 w-96 h-96 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse-glow" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="max-w-5xl mx-auto relative z-10">
        <div className="text-center mb-10 animate-fade-in">
          <h1 className="text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-pink-200 mb-3 drop-shadow-2xl">
            🍅 Pomodoro Timer
          </h1>
          <p className="text-purple-200 text-lg font-medium">Odaklan, Çalış, Başar</p>
        </div>

        {/* Timer Card */}
        <div className={`glass-strong rounded-3xl shadow-2xl p-10 mb-8 border border-white/20 animate-fade-in ${isRunning ? 'animate-timer-pulse' : ''}`}>
          <div className="text-center">
            <div className={`inline-flex items-center gap-3 px-6 py-2 rounded-full mb-6 bg-gradient-to-r ${modeGradient} text-white shadow-lg`}>
              <span className="text-2xl">{modeEmoji}</span>
              <span className="text-xl font-bold">{modeLabel}</span>
            </div>
            
            {/* Circular Progress Timer */}
            <div className="relative inline-flex items-center justify-center mb-8">
              <svg className="transform -rotate-90 w-64 h-64">
                {/* Background circle */}
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke="rgba(255, 255, 255, 0.1)"
                  strokeWidth="12"
                  fill="none"
                />
                {/* Progress circle */}
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke={`url(#gradient-${mode})`}
                  strokeWidth="12"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300 ease-out"
                />
                <defs>
                  <linearGradient id="gradient-focus" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="50%" stopColor="#ec4899" />
                    <stop offset="100%" stopColor="#f43f5e" />
                  </linearGradient>
                  <linearGradient id="gradient-break" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22c55e" />
                    <stop offset="50%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#14b8a6" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl font-mono font-extrabold text-white mb-2 drop-shadow-lg">
                    {formatTime(remainingMs)}
                  </div>
                  <div className="text-sm text-purple-200 font-medium">
                    {Math.round(progress)}% tamamlandı
                  </div>
                </div>
              </div>
            </div>

            {/* Kontroller */}
            <div className="flex gap-4 justify-center flex-wrap">
              {!isRunning ? (
                <button
                  onClick={handleStart}
                  className="group relative px-8 py-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl font-bold text-lg transition-all duration-300 shadow-lg hover:shadow-2xl hover:scale-105 active:scale-95 overflow-hidden"
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span className="text-xl">▶️</span>
                    <span>Başlat</span>
                  </span>
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                </button>
              ) : (
                <button
                  onClick={handlePause}
                  className="group relative px-8 py-4 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 text-white rounded-xl font-bold text-lg transition-all duration-300 shadow-lg hover:shadow-2xl hover:scale-105 active:scale-95 overflow-hidden"
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <span className="text-xl">⏸️</span>
                    <span>Duraklat</span>
                  </span>
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                </button>
              )}
              <button
                onClick={handleReset}
                className="group relative px-6 py-4 bg-gradient-to-r from-slate-600 to-slate-700 hover:from-slate-700 hover:to-slate-800 text-white rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95"
              >
                <span className="flex items-center gap-2">
                  <span>🔄</span>
                  <span>Sıfırla</span>
                </span>
              </button>
              <button
                onClick={handleSkip}
                className="group relative px-6 py-4 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl font-semibold transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95"
              >
                <span className="flex items-center gap-2">
                  <span>⏭️</span>
                  <span>Geç</span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Ayarlar */}
        <div className="glass rounded-2xl shadow-xl p-6 mb-6 border border-white/20 animate-slide-in" style={{ animationDelay: '0.1s' }}>
          <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
            <span className="text-3xl">⚙️</span>
            <span>Ayarlar</span>
          </h2>
          <div className="space-y-5">
            <label className="flex items-center gap-4 cursor-pointer group p-3 rounded-xl hover:bg-white/10 transition-all duration-200">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
                className="w-6 h-6 text-purple-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer accent-purple-600"
              />
              <span className="text-white text-lg font-medium flex items-center gap-2">
                <span className="text-2xl">🔊</span>
                <span>Ses Açık</span>
              </span>
            </label>
            <label className="flex items-center gap-4 cursor-pointer group p-3 rounded-xl hover:bg-white/10 transition-all duration-200">
              <input
                type="checkbox"
                checked={settings.autoStart}
                onChange={(e) => updateSettings({ autoStart: e.target.checked })}
                className="w-6 h-6 text-purple-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer accent-purple-600"
              />
              <span className="text-white text-lg font-medium flex items-center gap-2">
                <span className="text-2xl">🔄</span>
                <span>Otomatik Başlat</span>
              </span>
            </label>
            <div className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/10 transition-all duration-200">
              <label className="flex items-center gap-4 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={(e) => updateSettings({ notificationsEnabled: e.target.checked })}
                  disabled={notificationPermission !== 'granted'}
                  className="w-6 h-6 text-purple-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer accent-purple-600 disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <span className="text-white text-lg font-medium flex items-center gap-2">
                  <span className="text-2xl">🔔</span>
                  <span>Bildirimler</span>
                </span>
              </label>
              {notificationPermission !== 'granted' && (
                <button
                  onClick={requestNotificationPermission}
                  className="px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-lg text-sm font-semibold transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95"
                >
                  İzin İste
                </button>
              )}
            </div>
          </div>
        </div>

        {/* İstatistikler */}
        <div className="glass rounded-2xl shadow-xl p-6 mb-6 border border-white/20 animate-slide-in" style={{ animationDelay: '0.2s' }}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-3">
              <span className="text-3xl">📊</span>
              <span>İstatistikler</span>
            </h2>
            <button
              onClick={handleResetStats}
              className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white rounded-lg text-sm font-semibold transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95"
            >
              Sıfırla
            </button>
          </div>

          {/* Bugün */}
          <div className="bg-gradient-to-br from-blue-500/20 to-purple-500/20 backdrop-blur-sm rounded-2xl p-6 mb-6 border border-white/20">
            <h3 className="font-bold text-white text-lg mb-4 flex items-center gap-2">
              <span>📅</span>
              <span>Bugün</span>
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <div className="text-sm text-purple-200 font-medium mb-2">Odaklanma</div>
                <div className="text-4xl font-extrabold text-white">
                  {secondsToMinutes(todayStats.focusSeconds)}
                  <span className="text-xl text-purple-200 ml-1">dk</span>
                </div>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <div className="text-sm text-purple-200 font-medium mb-2">Tamamlanan Pomodoro</div>
                <div className="text-4xl font-extrabold text-white flex items-center gap-2">
                  {todayStats.pomodorosCompleted}
                  <span className="text-2xl">🍅</span>
                </div>
              </div>
            </div>
          </div>

          {/* Son 7 Gün */}
          <div>
            <h3 className="font-bold text-white text-lg mb-4 flex items-center gap-2">
              <span>📈</span>
              <span>Son 7 Gün</span>
            </h3>
            <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar">
              {last7Days.map(({ date, stats }, index) => {
                const dateObj = new Date(date + 'T00:00:00'); // Timezone sorununu önlemek için
                const isToday = isMounted && date === todayKey;
                const dateStr = isToday
                  ? 'Bugün'
                  : dateObj.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

                return (
                  <div
                    key={date}
                    className={`flex justify-between items-center p-4 rounded-xl border transition-all duration-200 hover:scale-[1.02] ${
                      isToday 
                        ? 'bg-gradient-to-r from-blue-500/30 to-purple-500/30 border-blue-400/50 shadow-lg' 
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                    style={{ animationDelay: `${0.3 + index * 0.05}s` }}
                  >
                    <div className="font-semibold text-white text-lg">{dateStr}</div>
                    <div className="flex gap-6 items-center">
                      <div className="text-center">
                        <div className="text-xs text-purple-200 mb-1">Odaklanma</div>
                        <div className="text-white font-bold">
                          {secondsToMinutes(stats.focusSeconds)} dk
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs text-purple-200 mb-1">Pomodoro</div>
                        <div className="text-white font-bold flex items-center gap-1">
                          {stats.pomodorosCompleted} <span className="text-lg">🍅</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

