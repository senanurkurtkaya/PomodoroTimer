/**
 * İstatistik hesaplama ve yönetimi
 */

export interface DailyStats {
  focusSeconds: number;
  breakSeconds: number;
  pomodorosCompleted: number;
}

export interface StatsData {
  [date: string]: DailyStats;
}

const STATS_KEY = 'pomodoro-stats';

/**
 * Bugünün tarih string'ini döndürür (YYYY-MM-DD)
 */
export function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Tüm istatistikleri yükler
 */
export function loadStats(): StatsData {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const item = window.localStorage.getItem(STATS_KEY);
    if (item === null) {
      return {};
    }
    return JSON.parse(item) as StatsData;
  } catch (error) {
    console.warn('Failed to load stats:', error);
    return {};
  }
}

/**
 * İstatistikleri kaydeder
 */
export function saveStats(stats: StatsData): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return true;
  } catch (error) {
    console.warn('Failed to save stats:', error);
    return false;
  }
}

/**
 * Bugünün istatistiklerini döndürür
 */
export function getTodayStats(): DailyStats {
  const stats = loadStats();
  const todayKey = getTodayKey();
  return stats[todayKey] || { focusSeconds: 0, breakSeconds: 0, pomodorosCompleted: 0 };
}

/**
 * Bugünün istatistiklerini günceller
 */
export function updateTodayStats(updates: Partial<DailyStats>): void {
  const stats = loadStats();
  const todayKey = getTodayKey();
  const today = stats[todayKey] || { focusSeconds: 0, breakSeconds: 0, pomodorosCompleted: 0 };
  
  stats[todayKey] = {
    ...today,
    ...updates,
  };
  
  saveStats(stats);
}

/**
 * Son 7 günün istatistiklerini döndürür
 */
export function getLast7DaysStats(): Array<{ date: string; stats: DailyStats }> {
  const stats = loadStats();
  const result: Array<{ date: string; stats: DailyStats }> = [];
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateKey = `${year}-${month}-${day}`;
    
    result.push({
      date: dateKey,
      stats: stats[dateKey] || { focusSeconds: 0, breakSeconds: 0, pomodorosCompleted: 0 },
    });
  }
  
  return result;
}

/**
 * Tüm istatistikleri sıfırlar
 */
export function resetAllStats(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(STATS_KEY);
  } catch (error) {
    console.warn('Failed to reset stats:', error);
  }
}

