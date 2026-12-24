// src/components/ui/SectionHeader.jsx
import React from "react";

/**
 * Reusable section label + title + optional text block
 */
function SectionHeader({ label, title, text, center = false }) {
  return (
    <div style={{ textAlign: center ? "center" : "left", marginBottom: 8 }}>
      {label && <span className="section-label">{label}</span>}
      <h3 className="section-title">{title}</h3>
      {text && <p className="section-text" style={{ margin: center ? "12px auto 0" : undefined }}>{text}</p>}
    </div>
  );
}

export default SectionHeader;
