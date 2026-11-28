// Square crop for the profile photo. Drag the image to position it, zoom with
// the slider; the circle shows how the avatar will look. On Save the visible
// square is drawn to an OUTPUT_SIZE canvas and handed back as a JPEG blob, so
// what gets uploaded is always a square, re-encoded image regardless of what
// the user picked (a 4 MB 4000x3000 photo comes out around 100-200 KB).
//
// Hand-rolled on purpose: the whole thing is ~150 lines and avoids adding a
// cropper dependency for one screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Slider, Typography } from 'antd';
import { ZoomInOutlined, ZoomOutOutlined } from '@ant-design/icons';

const { Text } = Typography;

export const OUTPUT_SIZE = 800; // px, square
const BOX = 320; // crop viewport in CSS px
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const JPEG_QUALITY = 0.9;

function clampOffset(offset, dispW, dispH) {
  // The image must always cover the whole crop box
  return {
    x: Math.min(0, Math.max(BOX - dispW, offset.x)),
    y: Math.min(0, Math.max(BOX - dispH, offset.y))
  };
}

export default function ImageCropModal({ file, open, onCancel, onCropped }) {
  const [src, setSrc] = useState(null);
  const [natural, setNatural] = useState(null); // { w, h }
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const imgRef = useRef(null);
  const dragRef = useRef(null); // { startX, startY, originX, originY }

  // Object URL for the picked file; revoked when the file changes / modal closes
  useEffect(() => {
    if (!file) {
      setSrc(null);
      setNatural(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setSrc(url);
    setZoom(1);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // "cover" scale: the smaller side fills the box at zoom 1
  const baseScale = useMemo(() => (natural ? Math.max(BOX / natural.w, BOX / natural.h) : 1), [natural]);
  const scale = baseScale * zoom;
  const dispW = natural ? natural.w * scale : BOX;
  const dispH = natural ? natural.h * scale : BOX;

  const onImageLoad = (e) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    setNatural({ w, h });
    // centre the image in the box
    const s = Math.max(BOX / w, BOX / h);
    setOffset({ x: (BOX - w * s) / 2, y: (BOX - h * s) / 2 });
  };

  // Keep the same image centre when zooming, then re-clamp
  const handleZoom = (next) => {
    if (!natural) return;
    const prevScale = baseScale * zoom;
    const nextScale = baseScale * next;
    const centreX = (BOX / 2 - offset.x) / prevScale;
    const centreY = (BOX / 2 - offset.y) / prevScale;
    const nextOffset = { x: BOX / 2 - centreX * nextScale, y: BOX / 2 - centreY * nextScale };
    setZoom(next);
    setOffset(clampOffset(nextOffset, natural.w * nextScale, natural.h * nextScale));
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, originX: offset.x, originY: offset.y };
  };
  const onPointerMove = (e) => {
    if (!dragRef.current || !natural) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset({ x: dragRef.current.originX + dx, y: dragRef.current.originY + dy }, dispW, dispH));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = async () => {
    if (!imgRef.current || !natural) return;
    setSaving(true);
    try {
      // Visible square in natural-image pixels
      const sx = -offset.x / scale;
      const sy = -offset.y / scale;
      const sw = BOX / scale;
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      // White backdrop so transparent PNGs don't become black in JPEG
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(imgRef.current, sx, sy, sw, sw, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      const blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), 'image/jpeg', JPEG_QUALITY)
      );
      await onCropped(blob);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Crop profile photo"
      open={open}
      onCancel={onCancel}
      onOk={handleSave}
      okText="Save photo"
      confirmLoading={saving}
      okButtonProps={{ disabled: !natural }}
      width={BOX + 48 + 24}
      destroyOnClose
      maskClosable={false}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: BOX,
            height: BOX,
            position: 'relative',
            overflow: 'hidden',
            borderRadius: 8,
            background: '#111',
            cursor: natural ? 'grab' : 'default',
            touchAction: 'none',
            userSelect: 'none'
          }}
          onPointerDown={natural ? onPointerDown : undefined}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={onImageLoad}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: dispW,
                height: dispH,
                transform: `translate(${offset.x}px, ${offset.y}px)`,
                maxWidth: 'none',
                pointerEvents: 'none'
              }}
            />
          )}
          {/* Circular preview mask: everything outside the circle is dimmed */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)',
              pointerEvents: 'none'
            }}
          />
        </div>

        <div style={{ width: BOX, display: 'flex', alignItems: 'center', gap: 10 }}>
          <ZoomOutOutlined style={{ color: '#8B979A' }} />
          <Slider
            style={{ flex: 1, margin: 0 }}
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={handleZoom}
            disabled={!natural}
            tooltip={{ formatter: (v) => `${Math.round(v * 100)}%` }}
          />
          <ZoomInOutlined style={{ color: '#8B979A' }} />
        </div>

        <Text type="secondary" style={{ fontSize: 12 }}>
          Drag to reposition · saved as {OUTPUT_SIZE}×{OUTPUT_SIZE} JPG
        </Text>
      </div>
    </Modal>
  );
}
