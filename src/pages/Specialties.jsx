// src/pages/Specialties.jsx
import { useEffect, useMemo, useState } from 'react';
import PageBanner from '../components/ui/PageBanner';
import { getDoctors } from '../data/store';
import { toSpecialtyCategory } from '../utils/specialty';
import { siteImage } from '../data/siteImages';
import './Specialties.css';

// Specialty → image-spot key (pictures are replaceable from /admin → Site Images)
const SPECIALTY_IMAGES = {
  'ALLERGIST AND IMMUNOLOGIST': 'specialty-allergist',
  AUDIOMETRY: 'specialty-audiometry',
  Cardiology: 'specialty-cardiology',
  CHIROPRACTOR: 'specialty-chiropractor',
  'CONSULTANT DIABETOLOGIST': 'specialty-daibatologist',
  Dentistry: 'specialty-dentistry',
  Dermatology: 'specialty-dermatology',
  DIBE: 'specialty-dibe',
  'Diet & Nutrition': 'specialty-diet-nutrition',
  ENDOCRINOLOGIST: 'specialty-endocrinologist',
  ENT: 'specialty-ent',
  Gastroenterology: 'specialty-gastroenterology',
  'General Surgery': 'specialty-general-surgery',
  Gynecology: 'specialty-gynecology',
  'Internal Medicine': 'specialty-daibatologist',
  NEONATOLOGIST: 'specialty-neonatologist',
  'Neurology / Neurosurgery': 'specialty-neurology',
  Oncology: 'specialty-oncology',
  Orthopedics: 'specialty-orthopedics',
  PATHOLOGIST: 'specialty-pathologist',
  Pediatrics: 'specialty-pediatrics',
  PHYCOLOGIST: 'specialty-phycologist',
  'Plastic Surgery': 'specialty-plastic-surgery',
  Psychiatry: 'specialty-psychiatry',
  'Psychology / Speech': 'specialty-psychology-speech',
  Pulmonology: 'specialty-pulmonology',
  PUMONOLIGIST: 'specialty-pumonoligist',
  Radiology: 'specialty-radiology',
  RHEUMATOLOGIST: 'specialty-rheumatologist',
  'UROGOLIST AND INFERTILITY': 'specialty-urogolist-and-infertility',
  Urology: 'specialty-urology',
};

function getSpecialtyImage(specialty) {
  return siteImage(SPECIALTY_IMAGES[specialty] || 'specialty-default');
}

function handleSpecialtyImageError(event) {
  event.currentTarget.onerror = null;
  event.currentTarget.src = siteImage('specialty-default');
}

export default function Specialties() {
  const doctors = getDoctors();
  const [activeCategory, setActiveCategory] = useState('');

  const specialties = useMemo(() => {
    const set = new Set(doctors.map(d => toSpecialtyCategory(d.spec)).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    if (!activeCategory) return [];
    return doctors.filter(d => toSpecialtyCategory(d.spec) === activeCategory);
  }, [activeCategory, doctors]);

  useEffect(() => {
    const readHash = () => {
      const raw = (window.location.hash || '').replace('#', '').trim();
      if (!raw || !raw.startsWith('category=')) return;

      const cat = decodeURIComponent(raw.replace('category=', ''));
      setActiveCategory(cat);

      requestAnimationFrame(() => {
        const el = document.getElementById('spec-doctors');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    };

    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  return (
    <>
      <PageBanner title="Specialties" crumbs={['Home', 'Specialties']} />

      <section className="section">
        <div className="section-inner">
          <div className="spec__header">
            <p className="section-label">Department List</p>
            <h3 className="section-title">Our Medical Specialties</h3>
            <p className="section-text">
              Explore our clinical specialties and find the right doctor for your needs. Select a
              specialty to view available consultants and OPD timings.
            </p>
          </div>

          <div className="spec__grid">
            {specialties.map(spec => (
              <button
                key={spec}
                type="button"
                className={`spec__card card ${activeCategory === spec ? 'spec__card--active' : ''}`}
                onClick={() => {
                  setActiveCategory(spec);
                  window.location.hash = `category=${encodeURIComponent(spec)}`;
                }}
              >
                <span className="spec__image">
                  <img
                    src={getSpecialtyImage(spec)}
                    alt={spec}
                    loading="lazy"
                    onError={handleSpecialtyImageError}
                  />
                </span>
                <span className="spec__name">{spec}</span>
              </button>
            ))}
          </div>

          {activeCategory ? (
            <div className="spec__doctors" id="spec-doctors">
              <div className="spec__doctors-head">
                <p className="section-label">Specialty Doctors</p>
                <h3 className="section-title spec__doctors-title">{activeCategory}</h3>
              </div>

              <div className="spec__doctors-grid">
                {filteredDoctors.map(d => (
                  <div key={`${d.id}-${d.name}`} className="spec__doctor-card card">
                    <div className="spec__doctor-top">
                      <h4 className="spec__doctor-name">{d.name}</h4>
                      <p className="spec__doctor-branch">{d.branch || '—'}</p>
                    </div>
                    <p className="spec__doctor-meta">
                      <strong>Department:</strong> {d.spec || '—'}
                    </p>
                    <p className="spec__doctor-meta">
                      <strong>OPD Days:</strong> {d.opdDays || '—'}
                    </p>
                    <p className="spec__doctor-meta">
                      <strong>Time:</strong> {d.time || '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
