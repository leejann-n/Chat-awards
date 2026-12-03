// 카드를 인스타 스토리 비율(1080x1920) PNG로 만들고, 모바일이면 공유 시트로, 아니면 파일로 저장한다.
// 전부 브라우저 안에서만 처리한다. 이미지는 어디로도 전송되지 않는다.

import { siteHost } from './site';

export const STORY_W = 1080;
export const STORY_H = 1920;

const FAMILIES: { family: string; weights: number[] }[] = [
  { family: 'Noto Serif KR', weights: [600, 900] },
  { family: 'Noto Sans KR', weights: [400, 500, 700] },
  { family: 'Playfair Display', weights: [700, 900] },
  { family: 'Nanum Gothic Coding', weights: [400, 700] },
];

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });

const fontCache = new Map<string, string>();

/**
 * 카드에 실제로 쓰인 글자만 담은 폰트를 base64 @font-face로 만든다.
 * (구글 폰트 CSS는 교차 출처라 html-to-image가 직접 읽지 못한다.) 실패하면 빈 문자열 → 시스템 글꼴로 저장.
 */
export async function fontEmbedCss(text: string, families = FAMILIES): Promise<string> {
  const chars = [...new Set(text + '0123456789.,:()♥%·“”‘’…—~!?')].filter((c) => c.trim()).join('');
  const key = families.map((f) => f.family).join() + chars;
  const hit = fontCache.get(key);
  if (hit !== undefined) return hit;
  const jobs = families.flatMap((f) => f.weights.map((w) => ({ family: f.family, w })));
  try {
    const faces = await Promise.all(
      jobs.map(async ({ family, w }) => {
        try {
          const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${w}&text=${encodeURIComponent(chars)}`)).text();
          const src = /url\((https:[^)]+)\)/.exec(css)?.[1];
          if (!src) return '';
          const data = await toDataUrl(await (await fetch(src)).blob());
          return `@font-face{font-family:'${family}';font-weight:${w};src:url(${data});}`;
        } catch {
          return '';
        }
      }),
    );
    const css = faces.join('');
    fontCache.set(key, css);
    return css;
  } catch {
    return '';
  }
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export interface CaptureOptions {
  /** 이미지에서 뺄 요소 (HUD, 버튼, 진행 바 …) */
  exclude?: string;
  /** 캡처하는 동안 애니메이션을 멈추고 최종 모습으로 보이게 할 최상위 요소 */
  snapRoot?: HTMLElement | null;
  /** 배경을 직접 지정 (없으면 이미지 위·아래 가장자리 색을 이어 쓴다) */
  background?: string;
  /** 하단에 사이트 주소를 작게 표시 (기본 켬) */
  footer?: boolean;
  /** 아래에 비워 둘 높이(px). 영수증처럼 화면을 꽉 채우는 이미지에서 주소를 내용 위에 겹치지 않게 한다. */
  footerSpace?: number;
}

/** 이미지 맨 아래에 사이트 주소를 가는 선과 함께 작게 적는다. 인스타 스토리의 하단 UI에 가리지 않게 조금 위에 둔다. */
async function drawFooter(ctx: CanvasRenderingContext2D, plain = false) {
  const host = siteHost();
  if (!host) return;
  try { await document.fonts.load('500 30px "Noto Sans KR"', host); } catch { /* 폰트가 없으면 기본 글꼴 */ }
  const y = STORY_H - 84;
  if (!plain) { // 내용 위에 올릴 때만 글씨가 묻히지 않게 아래쪽을 살짝 어둡게
    const scrim = ctx.createLinearGradient(0, STORY_H - 230, 0, STORY_H);
    scrim.addColorStop(0, 'rgba(10, 3, 6, 0)');
    scrim.addColorStop(1, 'rgba(10, 3, 6, 0.6)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, STORY_H - 230, STORY_W, 230);
  }

  ctx.save();
  ctx.font = '500 30px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '3px';
  ctx.fillStyle = 'rgba(244, 222, 157, 0.92)';
  ctx.fillText(host, STORY_W / 2, y);
  const half = ctx.measureText(host).width / 2;
  ctx.strokeStyle = 'rgba(217, 178, 90, 0.55)';
  ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(STORY_W / 2 + dir * (half + 26), y);
    ctx.lineTo(STORY_W / 2 + dir * (half + 96), y);
    ctx.stroke();
  }
  ctx.restore();
}

/** 요소를 PNG로 찍어 1080x1920 캔버스 가운데에 맞춰 넣는다. */
export async function renderStoryPng(node: HTMLElement, opts: CaptureOptions = {}): Promise<Blob> {
  const { toPng } = await import('html-to-image');
  const root = opts.snapRoot ?? node;
  root.classList.add('snap');
  try {
    await nextFrame();
    await nextFrame();
    const fontEmbedCSS = await fontEmbedCss(node.textContent ?? '');
    const h = node.getBoundingClientRect().height || 860;
    const pixelRatio = Math.min(4, Math.max(1, STORY_H / h));
    const filter = (n: Node) => !(n instanceof HTMLElement && opts.exclude && (n.matches(opts.exclude)));
    const run = () => toPng(node, { pixelRatio, fontEmbedCSS, cacheBust: false, filter });
    // 사파리는 첫 호출이 빈 이미지로 나오는 경우가 있어 한 번 미리 그려 둔다 (html-to-image 알려진 문제)
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await run().catch(() => '');
    const url = await run();
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('image'));
      i.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = STORY_W;
    canvas.height = STORY_H;
    const ctx = canvas.getContext('2d')!;

    // 배경: 지정값이 없으면 이미지 위·아래 가장자리 색을 세로로 이어 위아래 여백이 티 나지 않게 한다.
    const probe = document.createElement('canvas');
    probe.width = img.width; probe.height = img.height;
    const pctx = probe.getContext('2d')!;
    pctx.drawImage(img, 0, 0);
    const px = (y: number) => {
      const d = pctx.getImageData(Math.floor(img.width / 2), Math.min(img.height - 1, Math.max(0, y)), 1, 1).data;
      return `rgb(${d[0]},${d[1]},${d[2]})`;
    };
    if (opts.background) {
      ctx.fillStyle = opts.background;
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, STORY_H);
      g.addColorStop(0, px(3));
      g.addColorStop(1, px(img.height - 4));
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, STORY_W, STORY_H);
    // 비율이 다르면 같은 이미지를 크게 늘려 흐리게 깔아 여백이 이어져 보이게 한다 (필터를 못 쓰는 브라우저는 위의 단색 그라데이션만)
    if (!opts.background && Math.abs(img.width / img.height - STORY_W / STORY_H) > 0.01 && 'filter' in ctx) {
      const cover = Math.max(STORY_W / img.width, STORY_H / img.height);
      ctx.save();
      ctx.filter = 'blur(48px) brightness(0.85)';
      ctx.drawImage(img, (STORY_W - img.width * cover) / 2, (STORY_H - img.height * cover) / 2, img.width * cover, img.height * cover);
      ctx.restore();
    }

    const space = opts.footer !== false && siteHost() ? (opts.footerSpace ?? 0) : 0;
    const scale = Math.min(STORY_W / img.width, (STORY_H - space) / img.height);
    const w = img.width * scale, hh = img.height * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (STORY_W - w) / 2, (STORY_H - space - hh) / 2, w, hh);
    if (opts.footer !== false) await drawFooter(ctx, space > 0);

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png'),
    );
  } finally {
    root.classList.remove('snap');
  }
}

export type ShareResult = 'shared' | 'saved' | 'cancelled';

/** 모바일(Web Share로 파일 공유 가능)이면 공유 시트, 아니면 PNG 다운로드 */
export async function shareOrSave(blob: Blob, filename: string, title: string): Promise<ShareResult> {
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  if (mobile && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'; // 사용자가 닫음
      // 그 밖의 실패는 아래에서 저장으로 대체
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
