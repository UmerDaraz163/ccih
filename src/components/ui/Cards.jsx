// src/components/ui/StatCard.jsx
import React from "react";
import "./Cards.css";

export function StatCard({ number, label }) {
  return (
    <div className="stat-card">
      <div className="stat-card__number">{number}</div>
      <div className="stat-card__label">{label}</div>
    </div>
  );
}

// ─────────────────────────────────────────────

// src/components/ui/DeptCard.jsx
export function DeptCard({ icon, name, onClick }) {
  return (
    <div className="dept-card" onClick={onClick}>
      <div className="dept-card__icon">{icon}</div>
      <div className="dept-card__name">{name}</div>
    </div>
  );
}

// ─────────────────────────────────────────────

// src/components/ui/DoctorCard.jsx
export function DoctorCard({ emoji, photo, name, specialty, experience }) {
  return (
    <div className="doctor-card">
      <div className="doctor-card__avatar">
        {photo ? <img src={photo} alt={name} /> : emoji}
      </div>
      <div className="doctor-card__name">{name}</div>
      <div className="doctor-card__specialty">{specialty}</div>
      {experience && <div className="doctor-card__exp">{experience} experience</div>}
    </div>
  );
}

// ─────────────────────────────────────────────

// src/components/ui/PackageCard.jsx
export function PackageCard({ emoji, category, name, price, onClick }) {
  return (
    <div className="package-card" onClick={onClick}>
      <div className="package-card__img">{emoji}</div>
      <div className="package-card__cat">{category}</div>
      <h4 className="package-card__name">{name}</h4>
      {price && <div className="package-card__price">{price}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────

// src/components/ui/NewsCard.jsx
export function NewsCard({ emoji, date, title, excerpt, onClick }) {
  return (
    <div className="news-card" onClick={onClick}>
      <div className="news-card__img">{emoji}</div>
      <div className="news-card__date">{date}</div>
      <h4 className="news-card__title">{title}</h4>
      {excerpt && <p className="news-card__excerpt">{excerpt}</p>}
      <div className="news-card__divider" />
      <span className="news-card__more">See More</span>
    </div>
  );
}

// ─────────────────────────────────────────────

// src/components/ui/LeaderCard.jsx
export function LeaderCard({ emoji, photo, name, role }) {
  return (
    <div className="leader-card">
      <div className="leader-card__avatar">
        {photo ? <img src={photo} alt={name} /> : emoji}
      </div>
      <div className="leader-card__name">{name}</div>
      <div className="leader-card__role">{role}</div>
    </div>
  );
}
