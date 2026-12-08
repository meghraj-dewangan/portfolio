import { useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router';
import { get } from '../../lib/api.js';

export const usePortfolioQuery = () =>
  useQuery({
    queryKey: ['portfolio'],
    queryFn: () => get('/portfolio'),
    // picks up admin changes when you come back to the tab
    refetchOnWindowFocus: true,
  });

/** Data already loaded by the layout. */
export const usePortfolio = () => useOutletContext();

const HAS_CONTENT = {
  about: ({ profile }) => Boolean(profile.about || profile.stats.length || profile.aboutImage),
  skills: ({ skills }) => skills.length > 0,
  projects: ({ projects }) => projects.length > 0,
  experience: ({ experiences }) => experiences.length > 0,
  education: ({ education }) => education.length > 0,
  services: ({ services }) => services.length > 0,
  certificates: ({ certificates }) => certificates.length > 0,
  testimonials: ({ testimonials }) => testimonials.length > 0,
  contact: () => true,
};

/** Sections in the admin's order, skipping hidden and empty ones. */
export const visibleSections = (data) =>
  data.settings.sections.filter((section) => section.visible && HAS_CONTENT[section.key]?.(data));

const NAV_LABELS = {
  about: 'About',
  skills: 'Skills',
  projects: 'Work',
  experience: 'Experience',
  services: 'Services',
  certificates: 'Certificates',
  contact: 'Contact',
};

export const navSections = (data) =>
  visibleSections(data)
    .filter((section) => NAV_LABELS[section.key])
    .map((section) => ({ key: section.key, label: NAV_LABELS[section.key] }));
