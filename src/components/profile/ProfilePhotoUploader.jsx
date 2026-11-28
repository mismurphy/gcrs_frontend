// Profile page identity avatar with photo upload / remove.
//
// Flow: pick file -> client checks (type, <= 5 MB, dimension advice) -> crop
// modal (square, zoom/pan) -> 800x800 JPEG -> POST /api/profile/avatar ->
// parent gets the new URL path; the header is told via a window event so it
// swaps its avatar without a reload.
import { useRef, useState } from 'react';
import { Avatar, Button, Tooltip, Typography, message } from 'antd';
import { CameraOutlined, DeleteOutlined } from '@ant-design/icons';
import api from '../../api/index';
import ImageCropModal from './ImageCropModal';

const { Text } = Typography;

const ACCEPT_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024; // hard limit (also enforced server-side)
const IDEAL_BYTES = 2 * 1024 * 1024; // "best size" upper end - advisory only
const MIN_RECOMMENDED_PX = 500; // advisory: smaller than this looks soft at 800x800

// Fired after upload/remove so other mounted views (header) can refresh.
export const PROFILE_IMAGE_EVENT = 'profile-image-updated';

export function profileImageUrl(profileImage) {
  if (!profileImage) return null;
  if (/^https?:\/\//i.test(profileImage)) return profileImage;
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
  return `${base}${profileImage}`;
}

function readImageSize(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/**
 * @param {object} props
 * @param {string|null} props.profileImage  current URL path ("/uploads/avatars/..") or null
 * @param {string} props.initials           fallback when there is no photo
 * @param {(profileImage: string|null) => void} props.onChange
 * @param {number} [props.size=84]
 * @param {object} [props.avatarStyle]      extra style for the antd Avatar (colours etc.)
 */
export default function ProfilePhotoUploader({ profileImage, initials, onChange, size = 84, avatarStyle }) {
  const inputRef = useRef(null);
  const [pickedFile, setPickedFile] = useState(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // Cache-bust after an upload so the browser doesn't show the old file at the same URL
  const [version, setVersion] = useState(0);

  const src = profileImageUrl(profileImage);
  const srcWithVersion = src && version ? `${src}?v=${version}` : src;

  const notifyOthers = (next) => {
    window.dispatchEvent(new CustomEvent(PROFILE_IMAGE_EVENT, { detail: { profile_image: next } }));
  };

  const handlePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;

    if (!ACCEPT_MIME.includes(file.type)) {
      message.error('Please choose a JPG, JPEG, PNG or WEBP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      message.error(`Image is ${(file.size / 1024 / 1024).toFixed(1)} MB - maximum allowed is 5 MB.`);
      return;
    }
    if (file.size > IDEAL_BYTES) {
      message.info('Large image - it will be resized to 800×800 after cropping.');
    }
    const dims = await readImageSize(file);
    if (!dims) {
      message.error('Could not read this image. Try a different file.');
      return;
    }
    if (Math.min(dims.w, dims.h) < MIN_RECOMMENDED_PX) {
      message.warning(`Photo is ${dims.w}×${dims.h}px - at least ${MIN_RECOMMENDED_PX}×${MIN_RECOMMENDED_PX}px is recommended for a sharp result.`);
    }
    setPickedFile(file);
    setCropOpen(true);
  };

  const handleCropped = async (blob) => {
    setBusy(true);
    try {
      const form = new FormData();
      form.append('avatar', blob, 'avatar.jpg');
      const res = await api.post('/api/profile/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      const next = res.data?.profile_image || null;
      setVersion(Date.now());
      onChange?.(next);
      notifyOthers(next);
      message.success('Profile photo updated');
      setCropOpen(false);
      setPickedFile(null);
    } catch (err) {
      message.error(err.response?.data?.message || err.message || 'Upload failed');
      throw err; // keep the crop modal open (its confirmLoading resets in finally)
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await api.delete('/api/profile/avatar');
      onChange?.(null);
      notifyOthers(null);
      message.success('Profile photo removed');
    } catch (err) {
      message.error(err.response?.data?.message || err.message || 'Could not remove photo');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <Avatar size={size} src={srcWithVersion || undefined} style={avatarStyle}>
          {initials}
        </Avatar>
        <Button
          type="primary"
          shape="circle"
          size="small"
          icon={<CameraOutlined />}
          onClick={() => inputRef.current?.click()}
          loading={busy}
          title="Change photo"
          aria-label="Change photo"
          style={{ position: 'absolute', right: -2, bottom: -2, boxShadow: '0 0 0 2px #fff' }}
        />
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_MIME.join(',')}
        onChange={handlePick}
        style={{ display: 'none' }}
      />

      {/* Change = camera badge on the avatar; only Remove needs its own control */}
      {src && (
        <Tooltip title="Remove photo">
          <Button
            size="small"
            type="text"
            danger
            shape="circle"
            icon={<DeleteOutlined />}
            onClick={handleRemove}
            disabled={busy}
            aria-label="Remove photo"
            style={{ marginTop: 8 }}
          />
        </Tooltip>
      )}
      <Text type="secondary" style={{ fontSize: 11, textAlign: 'center', lineHeight: 1.4, marginTop: src ? 2 : 10 }}>
        JPG / WEBP · best 1–2 MB, max 5 MB
        <br />
        500×500 px or larger recommended
      </Text>

      <ImageCropModal
        file={pickedFile}
        open={cropOpen}
        onCancel={() => {
          setCropOpen(false);
          setPickedFile(null);
        }}
        onCropped={handleCropped}
      />
    </div>
  );
}
