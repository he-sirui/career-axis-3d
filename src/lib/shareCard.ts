/**
 * Renders a shareable result image from the assessment data.
 *
 * Done with Canvas 2D rather than html2canvas so layout is consistent
 * across desktop/mobile and survives cross-origin/font issues. Output
 * is a portrait 1080×1620 PNG with a QR pointing back to the site.
 */
import QRCode from 'qrcode';
import { octantById } from '@/content/octants';
import type { Coords } from '@/db/schema';
import { quadrantId } from '@/scoring/aggregate';

export interface ShareCardOptions {
  coords: Coords;
  confidence: number;
  source: 'self' | 'observer';
  subjectName?: string | null;
  createdAt: number;
  locale: 'zh' | 'en';
  /** Absolute URL embedded in the QR code (typically the share URL). */
  qrUrl: string;
}

const W = 1080;
const H = 1620;
const PAD = 72;

const COLOR_BG = '#ffffff';
const COLOR_FG = '#111111';
const COLOR_MUTED = '#6b6b6b';
const COLOR_BORDER = '#e6e6e6';
const COLOR_SOFT_BG = '#f7f7f5';
const COLOR_TRACK = '#ececec';

const FONT_STACK =
  '"Inter", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
const FONT_MONO = 'ui-monospace, "SF Mono", "Menlo", "Cascadia Mono", "Roboto Mono", monospace';

interface Strings {
  brand: string;
  tagline: string;
  axes: { competence: string; compliance: string; authenticity: string };
  poles: {
    competence: [string, string];
    compliance: [string, string];
    authenticity: [string, string];
  };
  scanCta: string;
  anonymous: string;
}

const STRINGS: Record<'zh' | 'en', Strings> = {
  zh: {
    brand: '职场坐标 3D',
    tagline: '三维职场定位',
    axes: { competence: '专业', compliance: '顺从', authenticity: '本真' },
    poles: {
      competence: ['外行', '专业'],
      compliance: ['独立', '顺从'],
      authenticity: ['扮演', '本真'],
    },
    scanCta: '扫码测一下你的坐标',
    anonymous: '匿名结果',
  },
  en: {
    brand: 'Career Axis 3D',
    tagline: '3-axis workplace coordinate',
    axes: { competence: 'Expertise', compliance: 'Compliance', authenticity: 'Authenticity' },
    poles: {
      competence: ['outsider', 'expert'],
      compliance: ['autonomous', 'conform'],
      authenticity: ['performative', 'authentic'],
    },
    scanCta: 'Scan to find your own coordinate',
    anonymous: 'Anonymous result',
  },
};

function sourceLabel(locale: 'zh' | 'en', source: 'self' | 'observer'): string {
  if (locale === 'zh') return source === 'self' ? '自测结果' : '代评结果';
  return source === 'self' ? 'Self assessment' : 'Observer assessment';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  if (!text) return [];
  // CJK-friendly: split into "tokens" — words or single CJK chars.
  const tokens: string[] = [];
  let buf = '';
  for (const ch of text) {
    const isCjk = /[　-〿㐀-鿿＀-￯]/.test(ch);
    const isSpace = /\s/.test(ch);
    if (isCjk) {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
      tokens.push(ch);
    } else if (isSpace) {
      if (buf) {
        tokens.push(buf);
        buf = '';
      }
      tokens.push(' ');
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);

  const lines: string[] = [];
  let current = '';
  for (const tok of tokens) {
    const candidate = current + tok;
    if (ctx.measureText(candidate.trimEnd()).width <= maxWidth) {
      current = candidate;
    } else {
      if (current.trim()) lines.push(current.trimEnd());
      current = tok === ' ' ? '' : tok;
      if (lines.length >= maxLines) break;
    }
  }
  if (lines.length < maxLines && current.trim()) lines.push(current.trimEnd());
  // Truncate with ellipsis if there's still leftover.
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1] ?? '';
    const remainingIdx = tokens.indexOf(last) + 1;
    if (remainingIdx > 0 && remainingIdx < tokens.length) {
      let truncated = last;
      while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
        truncated = truncated.slice(0, -1);
      }
      lines[maxLines - 1] = `${truncated}…`;
    }
  }
  return lines;
}

function drawAxisRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  label: string,
  value: number,
  poles: [string, string],
) {
  const v = Math.max(-1, Math.min(1, value));

  // Label + numeric value
  ctx.fillStyle = COLOR_FG;
  ctx.font = `600 30px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x, y);

  const valStr = `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
  ctx.font = `500 30px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = v >= 0 ? COLOR_FG : COLOR_MUTED;
  ctx.fillText(valStr, x + width, y);

  // Track
  const trackY = y + 22;
  const trackH = 8;
  ctx.fillStyle = COLOR_TRACK;
  roundRect(ctx, x, trackY, width, trackH, trackH / 2);
  ctx.fill();

  // Center divider
  ctx.fillStyle = COLOR_BORDER;
  ctx.fillRect(x + width / 2 - 1, trackY - 4, 2, trackH + 8);

  // Filled segment (from center)
  const center = x + width / 2;
  const segW = (Math.abs(v) * width) / 2;
  if (segW > 0) {
    ctx.fillStyle = COLOR_FG;
    if (v >= 0) {
      roundRect(ctx, center, trackY, segW, trackH, trackH / 2);
    } else {
      roundRect(ctx, center - segW, trackY, segW, trackH, trackH / 2);
    }
    ctx.fill();
  }

  // Poles — keep close to the bar so each row reads as one unit, with
  // ample breathing room before the next row.
  ctx.font = `500 20px ${FONT_STACK}`;
  ctx.fillStyle = COLOR_MUTED;
  ctx.textAlign = 'left';
  const polesY = trackY + trackH + 24;
  ctx.fillText(poles[0].toUpperCase(), x, polesY);
  ctx.textAlign = 'right';
  ctx.fillText(poles[1].toUpperCase(), x + width, polesY);
}

export async function renderShareCard(opts: ShareCardOptions): Promise<Blob> {
  const { coords, source, subjectName, createdAt, locale, qrUrl } = opts;
  const strings = STRINGS[locale];

  const id = quadrantId(coords);
  const octant = octantById.get(id);
  if (!octant) throw new Error(`Unknown octant ${id}`);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not available');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, W, H);

  // 2. Top brand strip
  const headerY = 80;
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = `600 22px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(strings.brand.toUpperCase(), PAD, headerY);
  ctx.font = `400 22px ${FONT_STACK}`;
  ctx.textAlign = 'right';
  ctx.fillText(strings.tagline, W - PAD, headerY);

  // Divider
  ctx.fillStyle = COLOR_BORDER;
  ctx.fillRect(PAD, headerY + 16, W - PAD * 2, 1);

  // 3. Subject + source meta
  const metaTop = headerY + 60;
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = `600 20px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  const sourceLabelText = sourceLabel(locale, source).toUpperCase();
  ctx.fillText(sourceLabelText, PAD, metaTop);

  ctx.fillStyle = COLOR_FG;
  ctx.font = `600 56px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  const subjectDisplay = subjectName?.trim() || strings.anonymous;
  // Limit subject name to one line.
  const subjectLines = wrapText(ctx, subjectDisplay, W - PAD * 2, 1);
  ctx.fillText(subjectLines[0] ?? subjectDisplay, PAD, metaTop + 60);

  ctx.fillStyle = COLOR_MUTED;
  ctx.font = `400 22px ${FONT_STACK}`;
  ctx.fillText(
    new Date(createdAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US'),
    PAD,
    metaTop + 100,
  );

  // 4. Octant illustration (centered card)
  const imgCardX = PAD;
  const imgCardY = metaTop + 140;
  const imgCardW = W - PAD * 2;
  const imgCardH = 520;

  ctx.fillStyle = COLOR_SOFT_BG;
  roundRect(ctx, imgCardX, imgCardY, imgCardW, imgCardH, 28);
  ctx.fill();
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1;
  ctx.stroke();

  try {
    const img = await loadImage(octant.image);
    // Fit image inside the card, preserving aspect ratio.
    const innerPad = 32;
    const maxW = imgCardW - innerPad * 2;
    const maxH = imgCardH - innerPad * 2;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = imgCardX + (imgCardW - drawW) / 2;
    const drawY = imgCardY + (imgCardH - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } catch {
    // If image fails, render the octant id as a fallback glyph.
    ctx.fillStyle = COLOR_FG;
    ctx.font = `700 120px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(octant.id, imgCardX + imgCardW / 2, imgCardY + imgCardH / 2);
  }

  // 5. Octant label
  const titleY = imgCardY + imgCardH + 86;
  ctx.fillStyle = COLOR_FG;
  ctx.font = `700 72px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(locale === 'zh' ? octant.label_zh : octant.label_en, PAD, titleY);

  if (locale === 'zh') {
    ctx.fillStyle = COLOR_MUTED;
    ctx.font = `500 24px ${FONT_MONO}`;
    ctx.fillText(octant.label_en.toUpperCase(), PAD, titleY + 36);
  }

  // Description (wrap up to 2 lines)
  const descY = titleY + (locale === 'zh' ? 80 : 50);
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = `400 28px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  const description = locale === 'zh' ? octant.description_zh : octant.description_en;
  const descLines = wrapText(ctx, description, W - PAD * 2, 2);
  for (let i = 0; i < descLines.length; i++) {
    const line = descLines[i] ?? '';
    ctx.fillText(line, PAD, descY + i * 38);
  }

  // 6. Axis bars
  const axisStartY = descY + descLines.length * 38 + 60;
  const rowSpacing = 108;
  const axisOrder: Array<{
    key: 'competence' | 'compliance' | 'authenticity';
    val: number;
  }> = [
    { key: 'competence', val: coords.x },
    { key: 'compliance', val: coords.y },
    { key: 'authenticity', val: coords.z },
  ];
  for (let i = 0; i < axisOrder.length; i++) {
    const a = axisOrder[i]!;
    drawAxisRow(
      ctx,
      PAD,
      axisStartY + i * rowSpacing,
      W - PAD * 2,
      strings.axes[a.key],
      a.val,
      strings.poles[a.key],
    );
  }

  // 7. Footer: site label + QR
  const footerH = 200;
  const footerY = H - footerH - PAD / 2;
  ctx.fillStyle = COLOR_BORDER;
  ctx.fillRect(PAD, footerY - 24, W - PAD * 2, 1);

  // QR
  const qrSize = 180;
  const qrX = W - PAD - qrSize;
  const qrY = footerY - 8;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, qrUrl, {
    margin: 0,
    width: qrSize,
    color: { dark: '#111111', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Scan CTA — vertically centered against the QR. URL is no longer
  // printed next to the QR; the QR alone is enough to scan, and the
  // text URL was just visual noise.
  ctx.fillStyle = COLOR_FG;
  ctx.font = `600 32px ${FONT_STACK}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(strings.scanCta, PAD, qrY + qrSize / 2);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to create blob'));
        else resolve(blob);
      },
      'image/png',
      0.95,
    );
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isMobileUA(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export async function shareOrDownload(blob: Blob, filename: string, title: string) {
  // Only use the native share sheet on mobile. Desktop Safari technically
  // supports navigator.share too, but a popover is unexpected on desktop —
  // users want a real file in Downloads. Other desktop browsers don't
  // support it at all, so this also keeps cross-browser behavior consistent.
  const file = new File([blob], filename, { type: 'image/png' });
  const navAny = navigator as unknown as {
    canShare?: (data: { files?: File[] }) => boolean;
    share?: (data: { files?: File[]; title?: string }) => Promise<void>;
  };
  if (isMobileUA() && navAny.canShare?.({ files: [file] }) && navAny.share) {
    try {
      await navAny.share({ files: [file], title });
      return 'shared' as const;
    } catch {
      // User cancelled the share sheet — respect that, don't sneak a
      // download in as a "consolation prize".
      return 'cancelled' as const;
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded' as const;
}
