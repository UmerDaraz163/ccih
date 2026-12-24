// src/pages/Contact.jsx
import { useState } from 'react';
import PageBanner from '../components/ui/PageBanner';
import { contactInfo } from '../data';
import ContactIcon from "../components/ui/ContactIcon";
import './Contact.css';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const subject = form.subject || 'Website Contact Form Message';
    const body = [
      `Name: ${form.name}`,
      `Email: ${form.email}`,
      `Phone: ${form.phone || 'Not provided'}`,
      '',
      form.message,
    ].join('\n');
    window.location.href = `mailto:contactus@ccih.com.pk?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <>
      <PageBanner title="Contact Us" crumbs={['Home', 'Contact Us']} />

      <section className="section">
        <div className="section-inner">
          <div className="contact__layout">
            {/* Info */}
            <div>
              <p className="section-label">Get In Touch</p>
              <h3 className="section-title">We're Here to Help</h3>
              <p className="section-text contact__intro">
                Reach out to Capital Care International Hospital for appointments, inquiries, or any
                healthcare needs. Our team is available to assist you.
              </p>
              <div className="contact__info-list">
                {contactInfo.map(item => {
                  const content = (
                    <>
                      <div className="contact__info-icon" aria-hidden="true">
                        <ContactIcon name={item.key} />
                      </div>
                      <div>
                        <h5 className="contact__info-label">{item.label}</h5>
                        <p className="contact__info-value">{item.value}</p>
                      </div>
                    </>
                  );

                  if (item.href) {
                    return (
                      <a
                        key={item.label}
                        className="contact__info-item contact__info-item--link"
                        href={item.href}
                        target={item.external ? "_blank" : undefined}
                        rel={item.external ? "noreferrer" : undefined}
                      >
                        {content}
                      </a>
                    );
                  }

                  return (
                    <div key={item.label} className="contact__info-item">
                      {content}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Form */}
            <form className="contact__form card" onSubmit={handleSubmit}>
              <h3 className="contact__form-title">Send Us a Message</h3>
              <div className="contact__form-fields">
                <label className="contact__field">
                  <span>Your Name</span>
                  <input className="input" name="name" value={form.name} onChange={updateField} placeholder="Your Name" required />
                </label>
                <label className="contact__field">
                  <span>Email Address</span>
                  <input className="input" type="email" name="email" value={form.email} onChange={updateField} placeholder="Email Address" required />
                </label>
                <label className="contact__field">
                  <span>Phone Number <em>(optional)</em></span>
                  <input className="input" type="tel" name="phone" value={form.phone} onChange={updateField} placeholder="Phone Number" />
                </label>
                <label className="contact__field">
                  <span>Subject</span>
                  <select className="input" name="subject" value={form.subject} onChange={updateField}>
                    <option value="">Subject</option>
                    <option>Appointment Request</option>
                    <option>General Inquiry</option>
                    <option>Insurance</option>
                    <option>International Patient Services</option>
                    <option>Feedback</option>
                  </select>
                </label>
                <label className="contact__field">
                  <span>Message</span>
                  <textarea className="input contact__textarea" name="message" value={form.message} onChange={updateField} rows={5} placeholder="Your message..." required />
                </label>
                <button type="submit" className="btn-primary contact__submit">Send Message</button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Map */}
      <div className="contact__map" aria-label="Map location">
        <iframe
          className="contact__map-iframe"
          title="G-8 Branch Capital Plaza, Islamabad, Pakistan"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src="https://www.google.com/maps?q=G-8%20Branch%20Capital%20Plaza%2C%20Islamabad%2C%20Pakistan&output=embed"
        />
      </div>
    </>
  );
}
