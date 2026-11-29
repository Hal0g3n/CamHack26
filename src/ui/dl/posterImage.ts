// "Save poster": draws a wanted poster as one JPEG, on this device.
import type { ShameDetails } from '../../stores/profileStore';
import { posterFooter, stampText } from '../kit/WantedPoster';

const INK = '#1d1a39';
const W = 600;
const H = 800;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = src;
  });

/** Returns a JPEG data URL of the poster. */
export async function posterImage(face: string | null, name: string, d: Partial<ShameDetails>): Promise<string> {
  try {
    await document.fonts.load('40px Bungee');
  } catch {
    // the fallback font is fine
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  if (!x) return '';
  // Old paper with darker edges.
  const g = x.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 520);
  g.addColorStop(0, d.rare ? '#fff3c4' : '#f8e7bf');
  g.addColorStop(1, d.rare ? '#e8c35a' : '#d9b77c');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = INK;
  x.lineWidth = 10;
  x.strokeRect(5, 5, W - 10, H - 10);
  x.lineWidth = 3;
  x.strokeRect(22, 22, W - 44, H - 44);

  x.fillStyle = INK;
  x.textAlign = 'center';
  x.font = '400 92px Bungee, Impact, sans-serif';
  x.fillText('WANTED', W / 2, 128);
  x.font = 'italic 800 24px Nunito, system-ui, sans-serif';
  x.fillText(d.charge ?? 'for being in sync', W / 2, 168, W - 90);
  if (d.rare) {
    x.save();
    x.translate(W - 70, 56);
    x.rotate(0.25);
    x.font = '400 26px Bungee, Impact, sans-serif';
    x.fillStyle = '#ffd23f';
    x.fillRect(-70, -26, 140, 40);
    x.lineWidth = 4;
    x.strokeStyle = INK;
    x.strokeRect(-70, -26, 140, 40);
    x.fillStyle = INK;
    x.fillText('★ RARE', 0, 4);
    x.restore();
  }

  const fx = 90;
  const fy = 194;
  const fs = W - 180;
  x.fillStyle = '#fff';
  x.fillRect(fx, fy, fs, fs);
  if (face) {
    try {
      x.drawImage(await loadImage(face), fx, fy, fs, fs);
    } catch {
      // keep the blank frame
    }
  }
  x.lineWidth = 6;
  x.strokeRect(fx, fy, fs, fs);

  // The stamp, tilted across the bottom of the face.
  x.save();
  x.translate(W / 2 + 60, fy + fs - 40);
  x.rotate(-0.2);
  x.font = '400 34px Bungee, Impact, sans-serif';
  const stamp = stampText(d);
  const sw = x.measureText(stamp).width + 36;
  x.fillStyle = 'rgba(255, 248, 230, 0.85)';
  x.fillRect(-sw / 2, -30, sw, 56);
  x.strokeStyle = '#e11d48';
  x.lineWidth = 5;
  x.strokeRect(-sw / 2, -30, sw, 56);
  x.fillStyle = '#e11d48';
  x.fillText(stamp, 0, 12);
  x.restore();

  x.fillStyle = INK;
  x.font = '400 52px Bungee, Impact, sans-serif';
  x.fillText(name.toUpperCase().slice(0, 14), W / 2, fy + fs + 70, W - 80);
  x.font = '800 26px Nunito, system-ui, sans-serif';
  const looked = d.looked === 'FROZE' ? 'Froze' : d.looked === 'EARLY' ? 'Moved early' : d.looked ? `Looked ${d.looked}` : '';
  const what = [looked, d.pointed ? `finger ${d.pointed}` : ''].filter(Boolean).join(' · ');
  if (what) x.fillText(what, W / 2, fy + fs + 112, W - 80);
  x.font = '700 22px Nunito, system-ui, sans-serif';
  x.fillText(`${d.quip ?? posterFooter(d)}  ·  Caught lacking!`, W / 2, H - 46, W - 80);
  const url = c.toDataURL('image/jpeg', 0.9);
  c.width = 0;
  return url;
}

export function downloadImage(src: string, name: string) {
  const a = document.createElement('a');
  a.href = src;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
