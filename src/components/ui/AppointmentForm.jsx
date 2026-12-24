import { departments, leaders } from '../../data';
import './AppointmentForm.css';

export default function AppointmentForm() {
  return (
    <div className="appt-form">
      <h3 className="appt-form__title">Request an Appointment</h3>

      <div className="appt-form__grid">
        <input className="input" placeholder="Name" />
        <input className="input" placeholder="📞 +92 Phone" />
        <select className="input">
          <option value="">Specialty</option>
          {departments.map(d => (
            <option key={d.name}>{d.name}</option>
          ))}
        </select>
      </div>

      <div className="appt-form__grid">
        <select className="input">
          <option value="">Doctor</option>
          {leaders.map(l => (
            <option key={l.name}>{l.name}</option>
          ))}
        </select>
        <input className="input" placeholder="Email" />
        <input className="input" type="date" />
      </div>

      <select className="input appt-form__time">
        <option value="">Preferred Time</option>
        {['9:00 AM', '10:00 AM', '11:00 AM', '2:00 PM', '3:00 PM', '4:00 PM'].map(t => (
          <option key={t}>{t}</option>
        ))}
      </select>

      <button className="btn-primary appt-form__submit">Submit Now</button>
    </div>
  );
}
