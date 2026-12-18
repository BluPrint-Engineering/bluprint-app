import React from "react";
import { Avatar } from "./Avatar.jsx";
import { Icon } from "./Icon.jsx";

export function PhotoCircle({ name, src = null, onClick, className = "", ...rest }) {
  const hasPhoto = Boolean(src);
  const glyph = hasPhoto ? "ellipsis" : "camera";
  return (
    <button
      type="button"
      className={`bp-photo-circle ${className}`}
      aria-label={hasPhoto ? "Foto de perfil: trocar ou remover" : "Adicionar foto"}
      onClick={onClick}
      {...rest}
    >
      <Avatar name={name} src={src} size="xl" />
      <span className="bp-photo-circle__veil" aria-hidden="true">
        <Icon name={glyph} size={24} />
        {hasPhoto ? "Trocar ou remover" : "Adicionar foto"}
      </span>
      <span className="bp-photo-circle__badge" aria-hidden="true">
        <Icon name={glyph} size={20} />
      </span>
    </button>
  );
}
