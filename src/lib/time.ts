/**
 * Zaman formatlama ve hesaplama yardımcıları
 */

/**
 * Milisaniyeyi mm:ss formatına çevirir
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Saniyeyi dakikaya çevirir (gösterim için)
 */
export function secondsToMinutes(seconds: number): number {
  return Math.floor(seconds / 60);
}

