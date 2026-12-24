import { useState } from 'react';
import { heroSlides } from '../../data';
import { siteImage } from '../../data/siteImages';
import './HeroSlider.css';

export default function HeroSlider({ setPage }) {
  const [current, setCurrent] = useState(0);

  const prev = () => setCurrent(c => (c - 1 + heroSlides.length) % heroSlides.length);
  const next = () => setCurrent(c => (c + 1) % heroSlides.length);

  return (
    <div className="hero">
      {heroSlides.map((slide, i) => (
        <div
          key={i}
          className={`hero__slide ${i === current ? 'hero__slide--active' : ''}`}
          style={slide.imageKey ? { backgroundImage: `url("${siteImage(slide.imageKey)}")` } : undefined}
        >
          <div className="hero__inner">

            {/* Map / Pin Side */}
            <div className="hero__map-side">
              <div className="hero__tagline">{slide.tag}</div>
              <button className="btn-primary hero__cta" onClick={() => setPage('contact')}>
                Learn More
              </button>
            </div>

            {/* Text Content */}
            <div className="hero__content">
              <p className="hero__subtitle">{slide.subtitle}</p>
              <h1 className="hero__title">
                {slide.title.split(slide.titleHighlight).map((part, pi, arr) => (
                  <span key={pi}>
                    {part}
                    {pi < arr.length - 1 && (
                      <span className="hero__title--red">{slide.titleHighlight}</span>
                    )}
                  </span>
                ))}
              </h1>
              <p className="hero__desc">{slide.desc}</p>
            </div>

          </div>
        </div>
      ))}

      {/* Controls */}
      <button className="hero__arrow hero__arrow--prev" onClick={prev}>‹</button>
      <button className="hero__arrow hero__arrow--next" onClick={next}>›</button>

      <div className="hero__dots">
        {heroSlides.map((_, i) => (
          <span
            key={i}
            className={`hero__dot ${i === current ? 'hero__dot--active' : ''}`}
            onClick={() => setCurrent(i)}
          />
        ))}
      </div>
    </div>
  );
}

