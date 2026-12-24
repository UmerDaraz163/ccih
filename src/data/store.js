// Runtime site data.
// On startup the app fetches the latest doctors/jobs/gallery from the PHP API
// (managed in the /admin dashboard). If the API is unreachable — e.g. when
// running `npm start` without PHP — the bundled JSON files are used instead.
import bundledDoctors from './doctors.import.json';
import bundledJobs from './jobs.json';
import bundledGallery from './gallery.json';

const API_URL = `${process.env.PUBLIC_URL || ''}/api/data.php`;
const TIMEOUT_MS = 5000;

const state = {
  doctors: bundledDoctors,
  jobs: bundledJobs,
  gallery: bundledGallery,
  images: {},
  source: 'bundled',
};

export async function loadSiteData() {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, { cache: 'no-store', signal: controller?.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.doctors)) state.doctors = data.doctors;
    if (Array.isArray(data?.jobs) && data.jobs.length) state.jobs = data.jobs;
    if (Array.isArray(data?.gallery)) state.gallery = data.gallery;
    if (Array.isArray(data?.images)) {
      state.images = Object.fromEntries(data.images.filter((x) => x && x.id && x.src).map((x) => [x.id, x.src]));
    }
    state.source = 'api';
  } catch {
    // keep bundled data
  } finally {
    clearTimeout(timer);
  }
}

export const getDoctors = () => state.doctors;
export const getJobs = () => state.jobs;
export const getGallery = () => state.gallery;
export const getImageOverrides = () => state.images;
