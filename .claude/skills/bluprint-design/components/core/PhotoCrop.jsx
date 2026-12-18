import React from "react";
import { Icon } from "./Icon.jsx";
import { Slider } from "../forms/Slider.jsx";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function clampCrop(img, c) {
  return { size: c.size, x: clamp(c.x, 0, img.width - c.size), y: clamp(c.y, 0, img.height - c.size) };
}

export function PhotoCrop({ src, onChange, className = "", ...rest }) {
  const hole = React.useRef(null);
  const drag = React.useRef(null);
  const [img, setImg] = React.useState(null);
  const [crop, setCrop] = React.useState(null);
  const base = img ? Math.min(img.width, img.height) : 1;

  React.useEffect(() => {
    if (crop && onChange) onChange(crop);
  }, [crop]);

  const load = (e) => {
    const size = { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight };
    const side = Math.min(size.width, size.height);
    setImg(size);
    setCrop({ size: side, x: (size.width - side) / 2, y: (size.height - side) / 2 });
  };
  const move = (e) => {
    const d = drag.current;
    const px = hole.current ? hole.current.getBoundingClientRect().width : 0;
    if (!d || d.id !== e.pointerId || !crop || px <= 0) return;
    const k = crop.size / px;
    drag.current = { id: d.id, x: e.clientX, y: e.clientY };
    setCrop(clampCrop(img, { size: crop.size, x: crop.x - (e.clientX - d.x) * k, y: crop.y - (e.clientY - d.y) * k }));
  };
  const zoom = (z) => {
    const size = base / clamp(z, MIN_ZOOM, MAX_ZOOM);
    const cx = crop.x + crop.size / 2;
    const cy = crop.y + crop.size / 2;
    setCrop(clampCrop(img, { size, x: cx - size / 2, y: cy - size / 2 }));
  };
  const end = (e) => { if (drag.current && drag.current.id === e.pointerId) drag.current = null; };

  return (
    <div className={`bp-photo-crop ${className}`} {...rest}>
      <div
        ref={hole}
        className="bp-photo-crop__area"
        onPointerDown={(e) => {
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={load}
          style={img && crop
            ? { width: `${(img.width / crop.size) * 100}%`, left: `${(-crop.x / crop.size) * 100}%`, top: `${(-crop.y / crop.size) * 100}%` }
            : { visibility: "hidden" }}
        />
        <div className="bp-photo-crop__hole" aria-hidden="true" />
      </div>
      <p className="bp-photo-crop__hint">Arraste para posicionar</p>
      <div className="bp-photo-crop__zoom">
        <Icon name="minus" size={20} />
        <Slider
          aria-label="Aproximar"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.1}
          disabled={!crop}
          value={crop ? base / crop.size : MIN_ZOOM}
          onChange={(e) => zoom(Number(e.target.value))}
        />
        <Icon name="plus" size={20} />
      </div>
    </div>
  );
}
