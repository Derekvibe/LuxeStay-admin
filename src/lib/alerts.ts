/**
 * New-order alerts for the staff dashboard: a short chime, a flashing tab
 * title and (if allowed) a system notification. Browsers only let a page play
 * sound after the user has clicked something, so `unlockSound` is called from
 * the "Start shift" / "Turn on alerts" buttons.
 */
let audio: AudioContext | null = null;

export function unlockSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

export function chime() {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  [880, 1175].forEach((freq, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.18 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.35);
    osc.connect(gain).connect(audio!.destination);
    osc.start(now + i * 0.18);
    osc.stop(now + i * 0.18 + 0.4);
  });
}

let flashTimer: number | undefined;
let baseTitle = '';

/** Alternate the tab title until the page is looked at again. */
export function flashTitle(message: string) {
  if (!document.hidden) return;
  if (flashTimer) return;
  baseTitle = document.title;
  let on = false;
  flashTimer = window.setInterval(() => {
    on = !on;
    document.title = on ? message : baseTitle;
  }, 1000);
  const stop = () => {
    if (document.hidden) return;
    window.clearInterval(flashTimer);
    flashTimer = undefined;
    document.title = baseTitle;
    document.removeEventListener('visibilitychange', stop);
  };
  document.addEventListener('visibilitychange', stop);
}

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function askForNotifications() {
  unlockSound();
  if (!notificationsSupported() || Notification.permission !== 'default') return;
  await Notification.requestPermission().catch(() => undefined);
}

export function notify(title: string, body: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted' || !document.hidden) return;
  try {
    new Notification(title, { body, tag: 'luxestay-order' });
  } catch {
    /* some browsers only allow notifications from a service worker */
  }
}
