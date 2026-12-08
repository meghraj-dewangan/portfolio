/** Skills, experience, education, services, certificates, testimonials, social links and projects. */
import { z } from 'zod';
import { parse } from '../../../middlewares/validate.js';
import { ApiError } from '../../../utils/ApiError.js';
import { RESOURCES, SOCIAL_PLATFORMS } from '../../content/content.resources.js';
import {
  createEntry,
  deleteEntry,
  listEntries,
  reorder,
  updateEntry,
} from '../../content/content.service.js';
import { Resume } from '../../profile/resume.model.js';
import { Project } from '../../projects/project.model.js';
import { projectSchema } from '../../projects/project.schema.js';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  serializeProject,
  updateProject,
} from '../../projects/project.service.js';
import { assertFilesFree } from '../files.service.js';
import { day, fileRef, flag, id, link, list, number, object, optional, requiredDay, text } from './fields.js';

const visible = { visible: flag('Whether it is shown on the public site (the on/off toggle)') };

// [content type, singular, required fields, other fields, extra advice]
const TYPES = [
  ['skills', 'skill', { name: text('Skill name, unique') }, { category: text('Group, e.g. Frontend') }],
  [
    'experiences',
    'experience',
    { role: text('Job title'), company: text('Company'), startDate: requiredDay('Start date') },
    {
      companyUrl: link('Company website'),
      location: text('Location'),
      employmentType: text('e.g. Full-time, Internship'),
      endDate: day('End date'),
      current: flag('Still working there'),
      description: text('What was done'),
      technologies: list('Technologies used'),
    },
  ],
  [
    'education',
    'education',
    { degree: text('Degree or course'), institute: text('School or university') },
    {
      field: text('Field of study'),
      startDate: day('Start date'),
      endDate: day('End date'),
      current: flag('Still studying'),
      cgpa: number('CGPA out of 10'),
      marksObtained: number('Marks obtained'),
      totalMarks: number('Total marks'),
      description: text('Notes'),
    },
    'The percentage is calculated from marksObtained and totalMarks; always send both together.',
  ],
  [
    'services',
    'service',
    { title: text('Title') },
    {
      description: text('Description'),
      icon: text('Icon name, e.g. code'),
      features: list('Bullet points'),
      image: fileRef('Image (upload category "services")'),
    },
  ],
  [
    'certificates',
    'certificate',
    { title: text('Title') },
    {
      issuer: text('Issued by'),
      issueDate: day('Issue date'),
      credentialUrl: link('Verification link'),
      image: fileRef('Certificate image (upload category "certificates")'),
    },
  ],
  [
    'testimonials',
    'testimonial',
    { name: text('Person'), message: text('What they said') },
    {
      designation: text('Their job title'),
      company: text('Their company'),
      rating: z.number().int().min(1).max(5).describe('Stars, 1 to 5'),
      avatar: fileRef('Photo (upload category "testimonials")'),
    },
  ],
  [
    'social-links',
    'social_link',
    {
      platform: z.enum(SOCIAL_PLATFORMS).describe('One link per platform'),
      url: text('Full link starting with https://, mailto: or tel:'),
    },
    { label: text('Label') },
  ],
];

export const CONTENT_TYPES = TYPES.map(([type]) => type);
const contentType = z.enum(CONTENT_TYPES).describe('Which kind of content');

const some = (fields) => {
  if (!Object.keys(fields).length) throw new ApiError(422, 'Nothing to change: send at least one field');
  return fields;
};

const REORDERABLE = {
  ...Object.fromEntries(CONTENT_TYPES.map((type) => [type, RESOURCES[type].model])),
  projects: Project,
  resumes: Resume,
};

const projectFields = {
  slug: text('Part of the public link; made from the title when empty'),
  description: text('Full description in Markdown'),
  category: text('Category'),
  techStack: list('Technologies'),
  features: list('Key features'),
  cover: fileRef('Cover image (upload category "projects")'),
  gallery: list('Gallery image fileIds, up to 20'),
  liveUrl: link('Live demo'),
  githubUrl: link('Source code'),
  client: text('Client'),
  role: text('Your role'),
  completedAt: day('Completion date'),
  featured: flag('Featured on the home page (the star toggle)'),
  status: z.enum(['draft', 'published']).describe('published is visible to visitors, draft is hidden'),
};
const projectRequired = { title: text('Title'), summary: text('Short summary, max 300 characters') };

const projectFiles = (project) => [project?.cover, ...(project?.gallery ?? [])];
const adminProject = (project) => serializeProject(project, { admin: true });

export function registerContentTools(tool) {
  tool.read(
    'list_content',
    {
      title: 'List content',
      description: 'All entries of one kind, in site order, with ids and their visible toggle.',
      input: object({ type: contentType }),
    },
    async ({ type }) => ({ type, items: await listEntries(RESOURCES[type]) }),
  );

  for (const [type, singular, required, extra, advice = ''] of TYPES) {
    const config = RESOURCES[type];
    const label = singular.replace('_', ' ');
    tool.write(
      `create_${singular}`,
      {
        title: `Add ${label}`,
        description: `Adds a new ${label} to the portfolio. ${advice}`.trim(),
        input: object({ ...required, ...optional({ ...extra, ...visible }) }),
      },
      async (input) => {
        await assertFilesFree([input[config.assetField]]);
        return createEntry(config, parse(config.create, input));
      },
    );
    tool.write(
      `update_${singular}`,
      {
        title: `Update ${label}`,
        description: `Changes only the fields you send. Use visible to show or hide it. ${advice}`.trim(),
        input: object({ id, ...optional({ ...required, ...extra, ...visible }) }),
        idempotent: true,
      },
      async ({ id: entry, ...fields }) => {
        if (config.assetField) {
          const current = await config.model.findById(entry).lean();
          await assertFilesFree([fields[config.assetField]], [current?.[config.assetField]]);
        }
        return updateEntry(config, entry, parse(config.update, some(fields)));
      },
    );
  }

  tool.destroy(
    'delete_content',
    {
      title: 'Delete content',
      description: 'Permanently deletes one entry and its image. Ask the user before calling this.',
      input: object({ type: contentType, id }),
    },
    async (input) => ({ deleted: await deleteEntry(RESOURCES[input.type], input.id) }),
  );

  tool.write(
    'reorder_items',
    {
      title: 'Change order',
      description: 'Sets the order shown on the site. Send every id of that kind, in the wanted order.',
      input: object({
        type: z.enum(Object.keys(REORDERABLE)).describe('What to reorder'),
        ids: z.array(id).min(1).max(500),
      }),
      idempotent: true,
    },
    async ({ type, ids }) => {
      const model = REORDERABLE[type];
      const existing = (await model.find().select('_id').lean()).map((doc) => String(doc._id));
      const wanted = new Set(ids);
      // a partial list would leave two entries in the same place
      if (wanted.size !== ids.length || ids.length !== existing.length || !existing.every((item) => wanted.has(item))) {
        throw new ApiError(422, `Send each of the ${existing.length} ids exactly once`);
      }
      await reorder(model, ids);
      return { type, order: ids };
    },
  );

  tool.read(
    'list_projects',
    { title: 'List projects', description: 'All projects with status, featured toggle and views.', input: object({}) },
    async () => ({
      items: (await listProjects()).map((item) => serializeProject(item, { admin: true, full: false })),
    }),
  );

  tool.read(
    'get_project',
    { title: 'Get project', description: 'Everything about one project, including its gallery.', input: object({ id }) },
    async (input) => adminProject(await getProject(input.id)),
  );

  tool.write(
    'create_project',
    {
      title: 'Add project',
      description: 'Creates a project. It starts as a draft unless status is "published".',
      input: object({ ...projectRequired, ...optional(projectFields) }),
    },
    async (input) => {
      await assertFilesFree(projectFiles(input));
      return adminProject(await createProject(parse(projectSchema, input)));
    },
  );

  tool.write(
    'update_project',
    {
      title: 'Update project',
      description: 'Changes only the fields you send, including the status and featured toggles.',
      input: object({ id, ...optional({ ...projectRequired, ...projectFields }) }),
      idempotent: true,
    },
    async ({ id: project, ...fields }) => {
      const current = await Project.findById(project).select('cover gallery').lean();
      await assertFilesFree(projectFiles(fields), projectFiles(current));
      return adminProject(await updateProject(project, parse(projectSchema.partial(), some(fields))));
    },
  );

  tool.destroy(
    'delete_project',
    {
      title: 'Delete project',
      description: 'Permanently deletes a project and its images. Ask the user before calling this.',
      input: object({ id }),
    },
    async (input) => {
      const project = adminProject(await getProject(input.id));
      await deleteProject(input.id);
      return { deleted: { id: project.id, title: project.title } };
    },
  );
}
