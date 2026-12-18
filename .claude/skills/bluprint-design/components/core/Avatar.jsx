import React from "react";
import { Icon } from "./Icon.jsx";

/** Initials from a full name: first and last word. "Guilherme Lopes da Silva" -> "GS". */
export function initialsOf(name = "") {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "";
  return ((w[0][0] || "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name = "", src = null, size = "md", className = "", ...rest }) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [src]);
  const deleted = name === null;
  return (
    <span className={`bp-avatar bp-avatar--${size} ${deleted ? "bp-avatar--deleted" : ""} ${className}`} aria-hidden="true" {...rest}>
      {deleted ? <Icon name="user" style={{ width: "50%", height: "50%" }} /> : src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} /> : initialsOf(name)}
    </span>
  );
}
