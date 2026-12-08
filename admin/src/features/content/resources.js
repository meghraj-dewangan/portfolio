import {
  Award,
  Briefcase,
  GraduationCap,
  Layers,
  MessageSquareQuote,
  Share2,
  Sparkles,
} from 'lucide-react';
import { formatMonth } from '../../lib/utils.js';
import { SERVICE_ICONS, SOCIAL_PLATFORMS } from './icons.js';

const period = (item) => {
  const start = formatMonth(item.startDate);
  const end = item.current ? 'Present' : formatMonth(item.endDate);
  return [start, end].filter(Boolean).join(' – ');
};

const join = (...parts) => parts.filter(Boolean).join(' · ');
const options = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }));

const SKILL_CATEGORIES = [
  'Programming Languages', 'Frontend', 'Backend', 'Database', 'Mobile', 'DevOps', 'Cloud', 'Testing',
  'Tools', 'UI/UX Design', 'AI / Machine Learning', 'Data Science', 'Cybersecurity', 'CMS', 'Soft Skills', 'Other',
];

/** Same rounding as the server, which has the final say on the saved record. */
const percentage = ({ marksObtained, totalMarks }) => {
  const got = Number(marksObtained);
  const total = Number(totalMarks);
  if (!String(marksObtained).trim() || !(total > 0) || !(got >= 0) || got > total) return '';
  return `${Math.round((got / total) * 10000) / 100}%`;
};

/**
 * One entry per simple content type; the generic list page and form are built from it.
 * `summary` describes how a saved record looks in the list.
 */
export const RESOURCES = {
  skills: {
    endpoint: '/admin/skills',
    title: 'Skills',
    singular: 'skill',
    description: 'Shown on your site grouped by category.',
    icon: Sparkles,
    fields: [
      { name: 'name', label: 'Skill name', required: true, placeholder: 'React' },
      { name: 'category', label: 'Category', type: 'suggest', default: 'Frontend', options: SKILL_CATEGORIES },
    ],
    summary: (item) => ({ title: item.name, subtitle: item.category }),
  },
  experiences: {
    endpoint: '/admin/experiences',
    title: 'Experience',
    singular: 'experience',
    description: 'Your work history, shown as a timeline.',
    icon: Briefcase,
    size: 'lg',
    fields: [
      { name: 'role', label: 'Role', required: true, placeholder: 'Full Stack Developer' },
      { name: 'company', label: 'Company', required: true },
      { name: 'location', label: 'Location', placeholder: 'Pune / Remote' },
      { name: 'employmentType', label: 'Type', type: 'suggest', options: ['Full-time', 'Part-time', 'Internship', 'Freelance', 'Contract'] },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date', hidden: (values) => values.current },
      { name: 'current', label: 'I currently work here', type: 'switch', full: true },
      { name: 'companyUrl', label: 'Company website', type: 'url', full: true },
      { name: 'description', label: 'What did you do?', type: 'textarea', full: true },
      { name: 'technologies', label: 'Technologies', type: 'tags', full: true },
    ],
    summary: (item) => ({ title: `${item.role} · ${item.company}`, subtitle: join(period(item), item.location) }),
  },
  education: {
    endpoint: '/admin/education',
    title: 'Education',
    singular: 'education',
    description: 'Degrees, courses and schooling.',
    icon: GraduationCap,
    size: 'lg',
    fields: [
      { name: 'degree', label: 'Degree / course', required: true },
      { name: 'institute', label: 'Institute', required: true },
      { name: 'field', label: 'Field of study', full: true },
      { name: 'marksObtained', label: 'Marks obtained', inputMode: 'decimal', placeholder: '425', clears: ['totalMarks'] },
      { name: 'totalMarks', label: 'Out of (total marks)', inputMode: 'decimal', placeholder: '500', clears: ['marksObtained'] },
      { name: 'percentage', label: 'Percentage', type: 'computed', compute: percentage, empty: 'Calculated from the marks' },
      { name: 'cgpa', label: 'CGPA (out of 10)', inputMode: 'decimal', placeholder: '8.5' },
      { name: 'startDate', label: 'Start date', type: 'date' },
      { name: 'endDate', label: 'End date', type: 'date', hidden: (values) => values.current },
      { name: 'current', label: 'I am still studying here', type: 'switch', full: true },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
    summary: (item) => ({
      title: item.degree,
      subtitle: join(item.institute, period(item), item.percentage != null && `${item.percentage}%`, item.cgpa != null && `CGPA ${item.cgpa}`),
    }),
  },
  services: {
    endpoint: '/admin/services',
    title: 'Services',
    singular: 'service',
    description: 'What you offer to clients.',
    icon: Layers,
    size: 'lg',
    category: 'services',
    nameField: 'title',
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'icon', label: 'Icon', type: 'select', default: 'code', options: options(SERVICE_ICONS) },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
      { name: 'features', label: 'Highlights', type: 'tags', full: true },
      { name: 'image', label: 'Image (optional)', type: 'image', role: 'image', full: true },
      { name: 'visible', label: 'Show on frontend', description: 'Turn off to hide from your public site', type: 'switch', default: true, full: true },
    ],
    summary: (item) => ({ title: item.title, subtitle: item.description, image: item.image, icon: SERVICE_ICONS[item.icon]?.icon }),
  },
  certificates: {
    endpoint: '/admin/certificates',
    title: 'Certificates',
    singular: 'certificate',
    description: 'Certificates and achievements.',
    icon: Award,
    size: 'lg',
    category: 'certificates',
    nameField: 'title',
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'issuer', label: 'Issued by' },
      { name: 'issueDate', label: 'Issue date', type: 'date' },
      { name: 'credentialUrl', label: 'Verification link', type: 'url', full: true },
      { name: 'image', label: 'Certificate image', type: 'image', role: 'certificate', full: true },
      { name: 'visible', label: 'Show on frontend', description: 'Turn off to hide from your public site', type: 'switch', default: true, full: true },
    ],
    summary: (item) => ({ title: item.title, subtitle: join(item.issuer, formatMonth(item.issueDate)), image: item.image }),
  },
  testimonials: {
    endpoint: '/admin/testimonials',
    title: 'Testimonials',
    singular: 'testimonial',
    description: 'Kind words from clients and colleagues.',
    icon: MessageSquareQuote,
    size: 'lg',
    category: 'testimonials',
    nameField: 'name',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'designation', label: 'Designation' },
      { name: 'company', label: 'Company' },
      { name: 'rating', label: 'Rating', type: 'rating', default: 5 },
      { name: 'message', label: 'What they said', type: 'textarea', required: true, full: true },
      { name: 'avatar', label: 'Photo', type: 'image', role: 'avatar', round: true, full: true },
      { name: 'visible', label: 'Show on frontend', description: 'Turn off to hide from your public site', type: 'switch', default: true, full: true },
    ],
    summary: (item) => ({ title: item.name, subtitle: item.message, image: item.avatar }),
  },
  'social-links': {
    endpoint: '/admin/social-links',
    title: 'Social links',
    singular: 'link',
    description: 'Icons shown in the hero, contact section and footer.',
    icon: Share2,
    fields: [
      { name: 'platform', label: 'Platform', type: 'platform', required: true, default: 'github', options: SOCIAL_PLATFORMS, full: true },
      { name: 'url', label: 'Link', required: true, full: true, placeholder: (values) => SOCIAL_PLATFORMS[values.platform]?.placeholder },
      { name: 'label', label: 'Label (optional)', full: true },
    ],
    summary: (item) => ({
      title: item.label || SOCIAL_PLATFORMS[item.platform]?.label || item.platform,
      subtitle: item.url,
      icon: SOCIAL_PLATFORMS[item.platform]?.icon,
      color: SOCIAL_PLATFORMS[item.platform]?.color,
    }),
  },
};
