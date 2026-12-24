// Job listings live in jobs.json (seed data) and are edited live from the
// /admin dashboard. Always read them through these getters.
import { getJobs } from './store';

export { getJobs };

export const getDepartments = () => [...new Set(getJobs().map((j) => j.department).filter(Boolean))];

export const getJobLocations = () => [...new Set(getJobs().map((j) => j.location).filter(Boolean))];

export const PAKISTAN_PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
];

export function getJobById(jobId) {
  const jobs = getJobs();
  return jobs.find((j) => j.id === jobId) || jobs[0];
}
