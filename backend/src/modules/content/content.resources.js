import { z } from 'zod';
import { assetRef, date, optionalNumber, optionalText, requiredDate, requiredText, stringList, url } from '../../utils/validators.js';
import {
  Certificate,
  Education,
  Experience,
  Service,
  SocialLink,
  Skill,
  Testimonial,
} from './content.models.js';

export const SOCIAL_PLATFORMS = [
  'github', 'linkedin', 'x', 'instagram', 'facebook', 'youtube', 'whatsapp', 'telegram',
  'discord', 'medium', 'devto', 'stackoverflow', 'leetcode', 'hackerrank', 'behance',
  'dribbble', 'email', 'website',
];

const visible = z.boolean().optional();

const socialUrl = z
  .string({ error: 'Link is required' })
  .trim()
  .max(500)
  .regex(/^(https?:\/\/|mailto:|tel:)[^\s]+$/i, 'Start the link with https://, mailto: or tel:');

const endAfterStart = (data) => !data.startDate || !data.endDate || data.endDate >= data.startDate;
const endMessage = { message: 'End date cannot be before the start date', path: ['endDate'] };
const datesInOrder = [endAfterStart, endMessage];

// a percentage needs both numbers, and nobody scores more than the maximum.
// The two are set or cleared together, so an update can never leave just one behind.
const state = (value) => (value === undefined ? 'untouched' : value === null ? 'empty' : 'filled');
const bothMarks = [
  (data) => state(data.marksObtained) === state(data.totalMarks),
  { message: 'Enter both the marks obtained and the total marks', path: ['totalMarks'] },
];
const marksInRange = [
  (data) => data.marksObtained == null || data.totalMarks == null || data.marksObtained <= data.totalMarks,
  { message: 'Marks obtained cannot be more than the total marks', path: ['marksObtained'] },
];

/**
 * One entry per simple content type. `create` validates new records,
 * `update` accepts any subset of the same fields.
 */
function resource({ model, shape, rules = [], assetField, nameField, category }) {
  const base = z.object({ ...shape, visible });
  const checked = (schema) => rules.reduce((result, rule) => result.refine(...rule), schema);
  return {
    model,
    create: checked(base),
    update: checked(base.partial()),
    assetField,
    nameField,
    category,
  };
}

export const RESOURCES = {
  skills: resource({
    model: Skill,
    shape: {
      name: requiredText('Skill name', 60),
      category: optionalText(60),
    },
  }),
  experiences: resource({
    model: Experience,
    shape: {
      role: requiredText('Role', 120),
      company: requiredText('Company', 120),
      companyUrl: url,
      location: optionalText(120),
      employmentType: optionalText(60),
      startDate: requiredDate('Start date'),
      endDate: date,
      current: z.boolean().optional(),
      description: optionalText(3000),
      technologies: stringList(30, 60),
    },
    rules: [datesInOrder],
  }),
  education: resource({
    model: Education,
    shape: {
      degree: requiredText('Degree', 150),
      institute: requiredText('Institute', 150),
      field: optionalText(150),
      startDate: date,
      endDate: date,
      current: z.boolean().optional(),
      cgpa: optionalNumber('CGPA', 0, 10),
      marksObtained: optionalNumber('Marks obtained', 0, 100000),
      totalMarks: optionalNumber('Total marks', 1, 100000),
      description: optionalText(2000),
    },
    rules: [datesInOrder, bothMarks, marksInRange],
  }),
  services: resource({
    model: Service,
    shape: {
      title: requiredText('Title', 120),
      description: optionalText(1000),
      icon: optionalText(40),
      features: stringList(15, 120),
      image: assetRef,
    },
    assetField: 'image',
    nameField: 'title',
    category: 'services',
  }),
  certificates: resource({
    model: Certificate,
    shape: {
      title: requiredText('Title', 150),
      issuer: optionalText(150),
      issueDate: date,
      credentialUrl: url,
      image: assetRef,
    },
    assetField: 'image',
    nameField: 'title',
    category: 'certificates',
  }),
  testimonials: resource({
    model: Testimonial,
    shape: {
      name: requiredText('Name', 100),
      designation: optionalText(100),
      company: optionalText(100),
      message: requiredText('Message', 1000),
      rating: z.coerce.number().int().min(1).max(5).optional(),
      avatar: assetRef,
    },
    assetField: 'avatar',
    nameField: 'name',
    category: 'testimonials',
  }),
  'social-links': resource({
    model: SocialLink,
    shape: {
      platform: z.enum(SOCIAL_PLATFORMS, { error: 'Choose a platform' }),
      label: optionalText(60),
      url: socialUrl,
    },
  }),
};
