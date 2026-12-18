import React from "react";
import { Avatar } from "./Avatar.jsx";
import { Icon } from "./Icon.jsx";

export function PhotoCircle({ name, src = null, onClick, className = "", ...rest }) {
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const hasPhoto = Boolean(src);
  return (
    <button
      type="button"
      className={`bp-photo-circle ${className}`}
      aria-label={hasPhoto ? "Foto de perfil: trocar ou remover" : "Adicionar foto"}
      data-active={hovered || focused || pressed}
      onClick={onClick}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => { setHovered(false); setPressed(false); }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...rest}
    >
      <Avatar name={name} src={src} size="xl" />
      <span className="bp-photo-circle__veil" aria-hidden="true">{hasPhoto ? "Trocar ou remover" : "Adicionar foto"}</span>
      <span className="bp-photo-circle__badge" aria-hidden="true">
        <Icon name={hasPhoto ? "ellipsis" : "camera"} size={20} />
      </span>
    </button>
  );
}
