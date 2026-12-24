// src/components/ui/Button.jsx
import React from "react";
import "./Button.css";

/**
 * Reusable Button
 * @param {string}   variant   - "primary" | "outline" | "ghost"
 * @param {string}   size      - "sm" | "md" | "lg"
 * @param {function} onClick
 * @param {node}     children
 */
function Button({ variant = "primary", size = "md", onClick, children, type = "button", style }) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size}`}
      onClick={onClick}
      style={style}
    >
      {children}
    </button>
  );
}

export default Button;
