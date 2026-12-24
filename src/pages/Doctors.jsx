// src/pages/Doctors.jsx
import PageBanner from '../components/ui/PageBanner';
import { getDoctors } from '../data/store';
import './Doctors.css';

export default function Doctors({ setPage }) {
  const doctors = getDoctors();
  return (
    <>
      <PageBanner title="Our Doctors" crumbs={['Home', 'Our Doctors']} />
      <section className="section">
        <div className="section-inner">
          <div className="doctors__header">
            <p className="section-label">Expert Medical Team</p>
            <h3 className="section-title">Meet Our Specialists</h3>
          </div>
          <div className="doctors__grid">
            {doctors.map((d) => (
              <div key={`${d.id}-${d.name}`} className="doctors__card card">
                <div className="doctors__avatar">
                  {d.photo ? (
                    <img className="doctors__avatar-img" src={d.photo} alt={d.name} loading="lazy" />
                  ) : (
                    '👨‍⚕️'
                  )}
                </div>
                <h4 className="doctors__name">{d.name}</h4>
                <button
                  type="button"
                  className="btn-primary doctors__btn"
                  onClick={() => setPage?.('doctor-details', { params: { doctorId: d.id } })}
                >
                  See More
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
