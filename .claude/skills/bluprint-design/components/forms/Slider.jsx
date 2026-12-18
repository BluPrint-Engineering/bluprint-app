import React from "react";

export function Slider({ className = "", ...rest }) {
  return <input type="range" className={`bp-slider ${className}`} {...rest} />;
}
