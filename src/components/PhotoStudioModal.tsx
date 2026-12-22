import React, { useEffect, useRef, useState } from 'react';
import { Award, Camera, Check, Download, Heart, Maximize2, Share2, Sparkles, X } from 'lucide-react';
import type { ParticipantProfile } from '../types/game';
import { PRESET_AVATARS } from '../data/catalog';
import { roomClient } from '../services/roomClient';
import { soundFx } from '../services/soundEffects';

type FrameStyle = 'polaroid' | 'postcard' | 'pure';
type PhotoTone = 'original' | 'warm' | 'rose' | 'frost';

const PHOTO_TONES: Array<{ id: PhotoTone; label: string; cssFilter: string }> = [
  { id: 'original', label: 'Natural', cssFilter: 'none' },
  { id: 'warm', label: 'Cine Cálido', cssFilter: 'sepia(0.14) saturate(1.18) contrast(1.04) brightness(1.03)' },
  { id: 'rose', label: 'Sueño Rosa', cssFilter: 'saturate(1.22) hue-rotate(-8deg) brightness(1.04)' },
  { id: 'frost', label: 'Invierno Azul', cssFilter: 'contrast(1.06) saturate(1.08) hue-rotate(6deg) brightness(1.03)' },
];

interface PhotoStudioModalProps {
  isOpen: boolean;
  participants: ParticipantProfile[];
  houseTitle: string;
  roomCode: string;
  decorCount: number;
  captureHouseImage: (width?: number, height?: number) => string;
  onSetCameraPreset: (preset: 'front' | 'angle' | 'top' | 'closeup') => void;
  onClose: () => void;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawAuthenticitySeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  options: {
    roomCode: string;
    decorCount: number;
    isCouple: boolean;
    goldTheme: boolean;
  }
) {
  const { roomCode, decorCount, isCouple, goldTheme } = options;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  const outerR = 96;
  const lobes = 24;
  ctx.beginPath();
  for (let i = 0; i <= lobes * 4; i++) {
    const a = (i / (lobes * 4)) * Math.PI * 2;
    const r = outerR + Math.sin(a * lobes) * 4.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const sealGrad = ctx.createRadialGradient(-20, -25, 10, 0, 0, outerR);
  if (goldTheme) {
    sealGrad.addColorStop(0, '#fde68a');
    sealGrad.addColorStop(0.55, '#d97706');
    sealGrad.addColorStop(1, '#92400e');
  } else {
    sealGrad.addColorStop(0, '#f43f5e');
    sealGrad.addColorStop(0.58, '#be123c');
    sealGrad.addColorStop(1, '#881337');
  }
  ctx.fillStyle = sealGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.strokeStyle = goldTheme ? '#fffbeb' : '#fde68a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 73, 0, Math.PI * 2);
  ctx.strokeStyle = goldTheme ? 'rgba(69, 26, 3, 0.55)' : 'rgba(254, 243, 199, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const inkPrimary = goldTheme ? '#3b1504' : '#fffaf0';
  const inkAccent = goldTheme ? '#7c2d12' : '#fde68a';

  ctx.fillStyle = inkAccent;
  ctx.font = '800 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ SELLO OFICIAL ★', 0, -45);

  ctx.save();
  ctx.translate(0, -18);
  ctx.fillStyle = inkPrimary;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(1, -5, 13, -5, 13, 3);
  ctx.bezierCurveTo(13, 9, 4, 14, 0, 18);
  ctx.bezierCurveTo(-4, 14, -13, 9, -13, 3);
  ctx.bezierCurveTo(-13, -5, -1, -5, 0, 4);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = inkPrimary;
  ctx.font = '800 15px Georgia, serif';
  ctx.fillText('AUTÉNTICA', 0, 14);

  ctx.fillStyle = inkAccent;
  ctx.font = '700 11px sans-serif';
  ctx.fillText(isCouple ? 'HECHA EN PAREJA' : 'DULCE HOGAR', 0, 31);

  const codeTag = roomCode && roomCode !== 'SOLO' ? `#${roomCode}` : 'NAVIDAD';
  ctx.fillStyle = inkPrimary;
  ctx.font = '800 11px monospace';
  ctx.fillText(`${codeTag} · ${decorCount} DULCES`, 0, 50);

  ctx.restore();
}

function dataUrlToBlobSync(dataUrl: string): Blob | null {
  try {
    const [header, b64] = dataUrl.split(',');
    if (!b64) return null;
    const mime = header.match(/data:(.*?);/)?.[1] || 'image/jpeg';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export const PhotoStudioModal: React.FC<PhotoStudioModalProps> = ({
  isOpen,
  participants,
  houseTitle,
  roomCode,
  decorCount,
  captureHouseImage,
  onSetCameraPreset,
  onClose,
}) => {
  const [frameStyle, setFrameStyle] = useState<FrameStyle>('polaroid');
  const [photoTone, setPhotoTone] = useState<PhotoTone>('original');
  const [showSeal, setShowSeal] = useState(true);
  const [dedication, setDedication] = useState('Hecha con todo nuestro amor esta Navidad');
  // Compact JPEG data URL (~220-350KB) for universal long-press Save-to-Photos on Android/iOS/WebViews
  const [previewJpgUrl, setPreviewJpgUrl] = useState<string>('');
  const [savedToast, setSavedToast] = useState(false);
  const [downloadingBusy, setDownloadingBusy] = useState(false);
  const [fullscreenViewer, setFullscreenViewer] = useState(false);
  const [renderingPhoto, setRenderingPhoto] = useState(false);

  const pngBlobRef = useRef<Blob | null>(null);
  const jpgBlobRef = useRef<Blob | null>(null);
  const generationIdRef = useRef(0);

  const isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isTouchMobile =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    (() => {
      try {
        return navigator.canShare({
          files: [new File([new Uint8Array([1])], 'test.jpg', { type: 'image/jpeg' })],
        });
      } catch {
        return false;
      }
    })();

  const setCompositeOutputFromCanvas = (canvas: HTMLCanvasElement, genId: number) => {
    if (genId !== generationIdRef.current) return;

    // 1. Compact JPEG (~1160px max) for <img> display & 100% reliable long-press saving on mobile
    const scale = Math.min(1, 1160 / Math.max(canvas.width, canvas.height));
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.round(canvas.width * scale);
    smallCanvas.height = Math.round(canvas.height * scale);
    const sCtx = smallCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#1b0d12';
      sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      const compactJpg = smallCanvas.toDataURL('image/jpeg', 0.92);
      setPreviewJpgUrl(compactJpg);
      jpgBlobRef.current = dataUrlToBlobSync(compactJpg);
    }

    // 2. Full-res JPEG & PNG blobs for direct Gallery/File downloads
    const fullJpgUrl = canvas.toDataURL('image/jpeg', 0.94);
    jpgBlobRef.current = dataUrlToBlobSync(fullJpgUrl);

    const pngDataUrl = canvas.toDataURL('image/png');
    pngBlobRef.current = dataUrlToBlobSync(pngDataUrl);

    canvas.toBlob((blob) => {
      if (blob && genId === generationIdRef.current) {
        pngBlobRef.current = blob;
      }
    }, 'image/png');

    canvas.toBlob(
      (blob) => {
        if (blob && genId === generationIdRef.current) {
          jpgBlobRef.current = blob;
        }
      },
      'image/jpeg',
      0.95
    );
  };

  const generateComposite = async () => {
    const genId = ++generationIdRef.current;
    setRenderingPhoto(true);
    try {
      const rawHouseUrl = captureHouseImage(1600, 1200);
      if (!rawHouseUrl || genId !== generationIdRef.current) return;

      const toneFilter = PHOTO_TONES.find((t) => t.id === photoTone)?.cssFilter || 'none';
      const houseImg = await loadImg(rawHouseUrl);
      if (genId !== generationIdRef.current) return;
      const isCouple = participants.length >= 2;

      if (frameStyle === 'pure') {
        const pureCanvas = document.createElement('canvas');
        pureCanvas.width = 1600;
        pureCanvas.height = 1200;
        const pCtx = pureCanvas.getContext('2d')!;
        pCtx.filter = toneFilter;
        pCtx.drawImage(houseImg, 0, 0, 1600, 1200);
        pCtx.filter = 'none';
        if (showSeal) {
          drawAuthenticitySeal(pCtx, 1450, 1055, {
            roomCode,
            decorCount,
            isCouple,
            goldTheme: true,
          });
        }
        setCompositeOutputFromCanvas(pureCanvas, genId);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1520;
      const ctx = canvas.getContext('2d')!;

      if (frameStyle === 'polaroid') {
        const bgGrad = ctx.createLinearGradient(0, 0, 1600, 1520);
        bgGrad.addColorStop(0, '#fff9f2');
        bgGrad.addColorStop(1, '#fceee6');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, 1600, 1520);

        ctx.strokeStyle = '#e7c4a8';
        ctx.lineWidth = 8;
        ctx.strokeRect(28, 28, 1544, 1464);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.strokeRect(42, 42, 1516, 1436);

        ctx.save();
        drawRoundedRect(ctx, 80, 80, 1440, 1080, 26);
        ctx.clip();
        ctx.filter = toneFilter;
        ctx.drawImage(houseImg, 80, 80, 1440, 1080);
        ctx.filter = 'none';
        ctx.restore();

        ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
        for (const [bx, by, br] of [
          [140, 1275, 14],
          [1460, 1275, 14],
          [190, 1340, 8],
          [1410, 1340, 8],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#5c1d24';
        ctx.font = '700 54px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(houseTitle || 'Nuestro Dulce Hogar', 800, 1245);

        ctx.fillStyle = '#9a3b47';
        ctx.font = '600 32px Georgia, serif';
        ctx.fillText(dedication || 'Feliz Navidad juntos', 800, 1305);
      } else {
        const cardGrad = ctx.createLinearGradient(0, 0, 1600, 1520);
        cardGrad.addColorStop(0, '#45121b');
        cardGrad.addColorStop(1, '#1c1026');
        ctx.fillStyle = cardGrad;
        ctx.fillRect(0, 0, 1600, 1520);

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 10;
        ctx.strokeRect(32, 32, 1536, 1456);
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
        ctx.lineWidth = 3;
        ctx.strokeRect(48, 48, 1504, 1424);

        ctx.save();
        drawRoundedRect(ctx, 84, 84, 1432, 1074, 28);
        ctx.clip();
        ctx.filter = toneFilter;
        ctx.drawImage(houseImg, 84, 84, 1432, 1074);
        ctx.filter = 'none';
        ctx.restore();

        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        for (const [bx, by, br] of [
          [140, 1260, 12],
          [1460, 1260, 12],
          [200, 1330, 7],
          [1400, 1330, 7],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#fef3c7';
        ctx.font = '700 54px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`✨ ${houseTitle || 'Nuestro Dulce Hogar'} ✨`, 800, 1245);

        ctx.fillStyle = '#fecdd3';
        ctx.font = '600 32px Georgia, serif';
        ctx.fillText(dedication || 'Feliz Navidad juntos', 800, 1305);
      }

      const sorted = [...participants].sort((a, b) => a.slot - b.slot);
      const namesLabel =
        sorted.length >= 2
          ? `${sorted[0].name}  ❤️  ${sorted[1].name}`
          : sorted[0]?.name || 'Dulce Hogar';

      const dateStr = new Date().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const drawAvatarCircle = async (
        p: ParticipantProfile | undefined,
        cx: number,
        cy: number
      ) => {
        if (!p) return;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = '#be123c';
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = p.accentColor || '#fbbf24';
        ctx.stroke();
        ctx.clip();

        if (p.avatarType === 'photo' && p.photoDataUrl) {
          try {
            const avImg = await loadImg(p.photoDataUrl);
            ctx.drawImage(avImg, cx - 48, cy - 48, 96, 96);
          } catch {
            // fallback emoji below
          }
        } else {
          const preset = PRESET_AVATARS.find((a) => a.id === p.presetAvatar) || PRESET_AVATARS[0];
          ctx.font = '52px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(preset.emoji, cx, cy + 3);
        }
        ctx.restore();
      };

      if (sorted[0]) await drawAvatarCircle(sorted[0], 330, 1405);
      if (sorted[1]) await drawAvatarCircle(sorted[1], 1270, 1405);

      ctx.fillStyle = frameStyle === 'polaroid' ? '#43141b' : '#fff8f0';
      ctx.font = '700 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(namesLabel, 800, 1395);

      ctx.fillStyle = frameStyle === 'polaroid' ? '#9f6b58' : '#fda4af';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(dateStr, 800, 1442);

      if (showSeal) {
        drawAuthenticitySeal(ctx, 1395, 1050, {
          roomCode,
          decorCount,
          isCouple,
          goldTheme: frameStyle === 'postcard',
        });
      }

      setCompositeOutputFromCanvas(canvas, genId);
    } finally {
      if (genId === generationIdRef.current) {
        setRenderingPhoto(false);
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      soundFx.playCameraShutter();
      generateComposite();
    } else {
      setFullscreenViewer(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, frameStyle, photoTone, showSeal, dedication]);

  if (!isOpen) return null;

  const buildBaseSlug = () =>
    (houseTitle || 'casita-jengibre')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'casita-jengibre';

  const buildFileName = (ext: 'png' | 'jpg') => `${buildBaseSlug()}.${ext}`;

  const triggerBlobDownload = (blob: Blob, ext: 'png' | 'jpg') => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = buildFileName(ext);
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  };

  const downloadViaHttpAttachment = async (blob: Blob, ext: 'png' | 'jpg') => {
    setDownloadingBusy(true);
    try {
      const url = await roomClient.preparePhotoDownloadUrl(blob, buildBaseSlug());
      window.location.assign(url);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
      return true;
    } catch {
      triggerBlobDownload(blob, ext);
      return false;
    } finally {
      setDownloadingBusy(false);
    }
  };

  const handleDownloadPrimary = async () => {
    if (downloadingBusy) return;

    // On iOS Safari, navigator.share({ files }) is the native path to "Guardar imagen" into Apple Photos
    if (isIOS && canShareFiles && pngBlobRef.current) {
      try {
        const file = new File([pngBlobRef.current], buildFileName('png'), { type: 'image/png' });
        await navigator.share({
          title: houseTitle || 'Nuestra Casita de Jengibre',
          files: [file],
        });
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 3000);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    const useJpg = isTouchMobile && Boolean(jpgBlobRef.current);
    const blob = useJpg ? jpgBlobRef.current! : pngBlobRef.current || jpgBlobRef.current;
    if (!blob) return;
    const ext = useJpg ? 'jpg' : 'png';

    // On mobile browsers/WebViews (Bing, WhatsApp, Android WebView), blob: downloads are silently ignored;
    // serve a real HTTPS GET URL with Content-Disposition: attachment instead!
    if (isTouchMobile) {
      const ok = await downloadViaHttpAttachment(blob, ext);
      if (!ok) {
        setFullscreenViewer(true);
      }
      return;
    }

    triggerBlobDownload(blob, ext);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3500);
  };

  const handleExplicitFormatDownload = async (ext: 'png' | 'jpg') => {
    if (downloadingBusy) return;
    const blob = ext === 'png' ? pngBlobRef.current : jpgBlobRef.current;
    if (!blob) return;
    if (isTouchMobile) {
      await downloadViaHttpAttachment(blob, ext);
      return;
    }
    triggerBlobDownload(blob, ext);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleShareOrExpand = async () => {
    const blob = jpgBlobRef.current || pngBlobRef.current;
    if (!blob) {
      setFullscreenViewer(true);
      return;
    }
    const isPng = blob === pngBlobRef.current;
    const file = new File([blob], buildFileName(isPng ? 'png' : 'jpg'), {
      type: isPng ? 'image/png' : 'image/jpeg',
    });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: houseTitle || 'Nuestra Casita de Jengibre',
          text: dedication,
          files: [file],
        });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    setFullscreenViewer(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-md sm:p-6">
      <div className="custom-scroll relative my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-amber-200/25 bg-[#241016] p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Estudio Fotográfico de Recuerdos
              </h2>
              <p className="text-xs text-rose-100/75">
                Guarda la foto de su casita directo en tu galería o compártela
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 p-2 text-white/80 transition hover:bg-white/20"
            aria-label="Cerrar estudio fotográfico"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-[1.25fr_1fr]">
          {/* Preview (uses compact JPEG so long-press Save works on ALL mobile browsers) */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/35 p-3">
            {previewJpgUrl ? (
              <img
                src={previewJpgUrl}
                alt="Foto de la casita de jengibre"
                style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
                className="max-h-[230px] w-auto select-auto rounded-xl object-contain shadow-xl sm:max-h-[340px]"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-rose-100/60">
                Revelando foto mágica...
              </div>
            )}

            {/* Quick angle buttons */}
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {(
                [
                  ['angle', 'Ángulo 3/4'],
                  ['front', 'Frente'],
                  ['closeup', 'Acercar'],
                  ['top', 'Desde arriba'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onSetCameraPreset(preset);
                    setTimeout(() => generateComposite(), 460);
                  }}
                  className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-rose-50 transition hover:bg-white/20"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                  Marco del recuerdo
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['polaroid', 'Polaroid'],
                      ['postcard', 'Postal'],
                      ['pure', 'Foto HD'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFrameStyle(id)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        frameStyle === id
                          ? 'border-amber-300 bg-amber-400/25 text-white'
                          : 'border-white/10 bg-white/5 text-rose-100/75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                  Filtro de color
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PHOTO_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setPhotoTone(tone.id)}
                      className={`rounded-xl border py-1.5 text-[11px] font-bold transition ${
                        photoTone === tone.id
                          ? 'border-rose-300 bg-rose-500/25 text-white'
                          : 'border-white/10 bg-white/5 text-rose-100/75'
                      }`}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSeal((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  showSeal
                    ? 'border-amber-300/50 bg-amber-400/15 text-amber-100'
                    : 'border-white/10 bg-white/5 text-rose-100/65'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 text-amber-300" />
                  Sello de autenticidad
                </span>
                <span>{showSeal ? 'Sí' : 'No'}</span>
              </button>

              {frameStyle !== 'pure' && (
                <div>
                  <label className="mb-1.5 flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-amber-200/90">
                    <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                    Dedicatoria en la foto
                  </label>
                  <textarea
                    rows={2}
                    maxLength={64}
                    value={dedication}
                    onChange={(e) => setDedication(e.target.value)}
                    className="w-full resize-none rounded-xl border border-white/15 bg-black/35 p-2.5 text-xs text-white outline-none focus:border-amber-300"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={renderingPhoto || downloadingBusy || !previewJpgUrl}
                onClick={handleDownloadPrimary}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
              >
                {savedToast ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                {downloadingBusy
                  ? 'Preparando descarga...'
                  : savedToast
                  ? '¡Descarga iniciada!'
                  : isIOS
                  ? 'Guardar en Fotos'
                  : isTouchMobile
                  ? 'Guardar en Galería (JPG)'
                  : 'Guardar en Galería (PNG)'}
              </button>

              <div className={canShareFiles ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-1'}>
                {canShareFiles && (
                  <button
                    type="button"
                    disabled={renderingPhoto || !previewJpgUrl}
                    onClick={handleShareOrExpand}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-amber-300/35 bg-amber-400/15 px-3 py-2.5 text-[11px] font-extrabold text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-60"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Compartir</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={renderingPhoto || !previewJpgUrl}
                  onClick={() => setFullscreenViewer(true)}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-[11px] font-extrabold text-rose-100 transition hover:bg-white/15 disabled:opacity-60"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Ver en grande</span>
                </button>
              </div>

              <p className="flex items-center justify-center gap-1 text-center text-[11px] text-rose-100/65">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
                En celular también puedes tocar «Ver en grande» y mantener presionada la foto
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen In-App Viewer with universal JPG long-press + direct JPG/PNG download */}
      {fullscreenViewer && previewJpgUrl && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/95 p-4 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setFullscreenViewer(false)}
            className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
            aria-label="Cerrar vista completa"
          >
            <X className="h-4 w-4" />
            Volver
          </button>

          <img
            src={previewJpgUrl}
            alt="Postal navideña lista para guardar"
            style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
            className="max-h-[70vh] w-auto max-w-full select-auto rounded-2xl object-contain shadow-2xl"
          />

          <p className="mt-4 max-w-md text-center text-xs font-semibold text-amber-100/90">
            📱 Mantén presionada la imagen y elige{' '}
            <span className="font-extrabold text-white">«Guardar imagen / Descargar»</span>, o usa un botón:
          </p>

          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={downloadingBusy}
              onClick={() => handleExplicitFormatDownload('jpg')}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-lg disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloadingBusy ? 'Preparando...' : 'Descargar JPG (Galería)'}
            </button>

            <button
              type="button"
              disabled={downloadingBusy}
              onClick={() => handleExplicitFormatDownload('png')}
              className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Descargar PNG (HD)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
