import React, { useEffect, useRef, useState } from 'react';
import { Check, Crop, X, ZoomIn } from 'lucide-react';

export type CropAspect = 'portrait' | 'square' | 'landscape' | 'original';

interface ImageCropModalProps {
  srcDataUrl: string;
  initialAspect?: CropAspect;
  onConfirm: (croppedDataUrl: string, aspect: CropAspect) => void;
  onCancel: () => void;
}

const ASPECT_RATIO_VAL: Record<Exclude<CropAspect, 'original'>, number> = {
  portrait: 3 / 4,
  square: 1,
  landscape: 16 / 9,
};

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  srcDataUrl,
  initialAspect = 'square',
  onConfirm,
  onCancel,
}) => {
  const [aspect, setAspect] = useState<CropAspect>(initialAspect);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = srcDataUrl;
  }, [srcDataUrl]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !imgEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ratio =
      aspect === 'original'
        ? imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight)
        : ASPECT_RATIO_VAL[aspect];

    const outW = ratio >= 1 ? 960 : Math.round(960 * ratio);
    const outH = ratio >= 1 ? Math.round(960 / ratio) : 960;
    canvas.width = outW;
    canvas.height = outH;

    ctx.fillStyle = '#05050A';
    ctx.fillRect(0, 0, outW, outH);

    const coverScale = Math.max(outW / imgEl.naturalWidth, outH / imgEl.naturalHeight) * zoom;
    const drawW = imgEl.naturalWidth * coverScale;
    const drawH = imgEl.naturalHeight * coverScale;
    const maxShiftX = Math.max(0, (drawW - outW) / 2);
    const maxShiftY = Math.max(0, (drawH - outH) / 2);

    const dx = (outW - drawW) / 2 + (offsetX / 100) * maxShiftX;
    const dy = (outH - drawH) / 2 + (offsetY / 100) * maxShiftY;

    // Couleurs 100% naturelles préservées sans aucun filtre violet
    ctx.drawImage(imgEl, dx, dy, drawW, drawH);
  }, [imgEl, aspect, zoom, offsetX, offsetY]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 16 }}>
            <Crop size={17} color="#20D9FF" /> Rognage & Cadrage de l’image
          </div>
          <button className="btn btn-icon btn-ghost" onClick={onCancel}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {(
            [
              { k: 'original', label: 'Original' },
              { k: 'portrait', label: 'Portrait (3:4)' },
              { k: 'square', label: 'Carré (1:1)' },
              { k: 'landscape', label: 'Paysage (16:9)' },
            ] as { k: CropAspect; label: string }[]
          ).map((item) => (
            <button
              key={item.k}
              className="btn"
              style={{
                padding: '6px 12px',
                fontSize: 12.5,
                borderColor: aspect === item.k ? '#20D9FF' : undefined,
                background: aspect === item.k ? 'rgba(32, 217, 255, 0.16)' : undefined,
              }}
              onClick={() => setAspect(item.k)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', background: '#05050A', borderRadius: 14, padding: 12, marginBottom: 14 }}>
          <canvas
            ref={previewCanvasRef}
            style={{ maxWidth: '100%', maxHeight: 340, borderRadius: 10, objectFit: 'contain' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
          <label style={{ fontSize: 12, color: '#A5A5B8' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <ZoomIn size={12} /> Zoom ({zoom.toFixed(1)}x)
            </span>
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="progress-range"
              style={{ width: '100%', marginTop: 6 }}
            />
          </label>
          <label style={{ fontSize: 12, color: '#A5A5B8' }}>
            Cadrage horizontal
            <input
              type="range"
              min={-100}
              max={100}
              value={offsetX}
              onChange={(e) => setOffsetX(Number(e.target.value))}
              className="progress-range"
              style={{ width: '100%', marginTop: 6 }}
            />
          </label>
          <label style={{ fontSize: 12, color: '#A5A5B8' }}>
            Cadrage vertical
            <input
              type="range"
              min={-100}
              max={100}
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              className="progress-range"
              style={{ width: '100%', marginTop: 6 }}
            />
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className="btn" onClick={onCancel}>
            Annuler
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!previewCanvasRef.current) return;
              onConfirm(previewCanvasRef.current.toDataURL('image/jpeg', 0.92), aspect);
            }}
          >
            <Check size={15} /> Appliquer ce cadrage
          </button>
        </div>
      </div>
    </div>
  );
};
