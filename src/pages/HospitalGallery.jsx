import { useEffect, useState } from "react";
import PageBanner from "../components/ui/PageBanner";
import { getGallery } from "../data/store";
import "./About.css";

// Photos are managed from the /admin dashboard (Gallery tab).
export default function HospitalGallery() {
  const photos = getGallery();
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    if (open < 0) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(-1);
      if (e.key === "ArrowRight") setOpen((i) => (i + 1) % photos.length);
      if (e.key === "ArrowLeft") setOpen((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, photos.length]);

  const current = open >= 0 ? photos[open] : null;

  return (
    <div className="about-page">
      <PageBanner title="Hospital Tour" crumbs={["Home", "About", "Hospital Tour"]} />

      <section className="section section--gray">
        <div className="section-inner">
          <div className="about__section-head">
            <p className="section-label">Hospital Tour</p>
            <h3 className="section-title">Take a quick tour inside CCIH</h3>
          </div>

          {photos.length ? (
            <div className="about__leadership-grid">
              {photos.map((img, i) => (
                <button
                  key={img.id ?? img.src}
                  type="button"
                  className="card gallery__item"
                  onClick={() => setOpen(i)}
                  aria-label={`View photo: ${img.alt || "Hospital photo"}`}
                >
                  <img src={img.src} alt={img.alt || "Hospital photo"} loading="lazy" />
                  {img.alt ? <span className="gallery__caption">{img.alt}</span> : null}
                </button>
              ))}
            </div>
          ) : (
            <p className="section-text">Photos coming soon.</p>
          )}
        </div>
      </section>

      {current ? (
        <div className="gallery__lightbox" role="dialog" aria-modal="true" onClick={() => setOpen(-1)}>
          <button type="button" className="gallery__close" aria-label="Close" onClick={() => setOpen(-1)}>✕</button>
          {photos.length > 1 ? (
            <button
              type="button"
              className="gallery__nav gallery__nav--prev"
              aria-label="Previous photo"
              onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + photos.length) % photos.length); }}
            >‹</button>
          ) : null}
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={current.src} alt={current.alt || "Hospital photo"} />
            {current.alt ? <figcaption>{current.alt}</figcaption> : null}
          </figure>
          {photos.length > 1 ? (
            <button
              type="button"
              className="gallery__nav gallery__nav--next"
              aria-label="Next photo"
              onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % photos.length); }}
            >›</button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
