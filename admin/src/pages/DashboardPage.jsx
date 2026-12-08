import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  CircleCheck,
  Download,
  Eye,
  FileText,
  FolderKanban,
  HardDrive,
  ImageOff,
  Mail,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { buttonClass } from '../components/ui/Button.jsx';
import { Badge, ErrorState, Skeleton } from '../components/ui/Feedback.jsx';
import { PageHeader, Section, Segmented } from '../components/ui/Page.jsx';
import { useMe } from '../features/auth/auth.js';
import { useRecoveryStatus } from '../features/auth/useRecoveryStatus.js';
import { CategoryColumns, DailyTable, Donut, Ring, TrendAreaChart, WeeklyBars } from '../features/dashboard/charts.jsx';
import { get } from '../lib/api.js';
import { cn, formatBytes, formatNumber, timeAgo } from '../lib/utils.js';

// a measure keeps its colour everywhere on the page
const MEASURES = [
  { field: 'projectViews', title: 'Project views', color: 'var(--chart-1)' },
  { field: 'resumeDownloads', title: 'Resume downloads', color: 'var(--chart-2)' },
  { field: 'messages', title: 'Messages', color: 'var(--chart-3)' },
];

const RANGES = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
];

const SETUP = [
  { key: 'name', label: 'Add your name and introduction', to: '/profile' },
  { key: 'avatar', label: 'Upload your photo', to: '/profile' },
  { key: 'resume', label: 'Upload your resume', to: '/resume' },
  { key: 'project', label: 'Publish a project', to: '/projects' },
];

const CONTENT = [
  { key: 'skills', label: 'Skills', to: '/skills' },
  { key: 'experiences', label: 'Experience', to: '/experience' },
  { key: 'education', label: 'Education', to: '/education' },
  { key: 'services', label: 'Services', to: '/services' },
  { key: 'certificates', label: 'Certificates', to: '/certificates' },
  { key: 'testimonials', label: 'Testimonials', to: '/testimonials' },
  { key: 'resumes', label: 'Resumes', to: '/resume' },
  { key: 'socialLinks', label: 'Social links', to: '/social-links' },
];

const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

/** This period and the one just before it, from the same daily series. */
function periods(series, days) {
  return { current: series.slice(-days), previous: series.slice(-days * 2, -days) };
}

/** How much of the site is filled in, with links to what is missing. */
function Completeness({ setup, content }) {
  const { data: recovery } = useRecoveryStatus();
  const checks = [
    ...SETUP.map((item) => ({ ...item, done: setup[item.key] })),
    { key: 'skills', label: 'Add your skills', to: '/skills', done: content.skills > 0 },
    { key: 'experience', label: 'Add experience', to: '/experience', done: content.experiences > 0 },
    { key: 'education', label: 'Add education', to: '/education', done: content.education > 0 },
    { key: 'social', label: 'Add social links', to: '/social-links', done: content.socialLinks > 0 },
    // left out until the answer arrives, so the figure does not jump
    ...(recovery ? [{ key: 'codes', label: 'Create recovery codes', to: '/account', done: recovery.remaining > 0 }] : []),
  ];
  const left = checks.filter((item) => !item.done);
  const done = checks.length - left.length;
  const percent = Math.round((done / checks.length) * 100);

  return (
    <section aria-label="Things to finish" className="card flex min-w-0 flex-col p-3.5 sm:p-4">
      <h2 className="text-sm font-semibold">Site completeness</h2>
      <div className="mt-3 flex items-center gap-4">
        <Ring percent={percent} />
        <p className="text-xs text-muted">
          <b className="block text-sm font-semibold text-ink">
            {done} of {checks.length} done
          </b>
          {left.length ? 'Finish these to make your portfolio complete.' : 'Everything important is filled in.'}
        </p>
      </div>
      {left.length ? (
        <ul className="mt-3 max-h-36 divide-y overflow-y-auto border-t">
          {left.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className="flex items-center justify-between gap-2 px-1 py-1.5 text-xs hover:bg-surface-2">
                {item.label}
                <ChevronRight className="size-3 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-auto flex items-center gap-1.5 pt-3 text-xs font-medium text-success">
          <CircleCheck className="size-4" /> All set
        </p>
      )}
    </section>
  );
}

function PeriodTrend({ now, before, days, fallback }) {
  const diff = now - before;
  if (before === 0 && now === 0) {
    return <span className="block truncate text-2xs text-muted">{fallback ?? `No change in ${days}d`}</span>;
  }
  const pct = before > 0 ? Math.round((diff / before) * 100) : null;
  const up = diff >= 0;
  const label = pct !== null ? `${Math.abs(pct)}%` : `+${formatNumber(Math.abs(diff))}`;
  return (
    <span className={cn('inline-flex items-center gap-1 truncate text-2xs font-medium', up ? 'text-success' : 'text-danger')}>
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      {label} vs prev {days}d
    </span>
  );
}

function Stat({ to, icon: Icon, label, value, trend, color = 'var(--accent)' }) {
  return (
    <Link to={to} className="card group flex flex-col justify-between gap-2.5 p-4 transition-colors hover:border-line-strong">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-xs leading-tight font-medium text-muted">{label}</span>
        <span
          className="grid size-7 shrink-0 place-items-center rounded-md"
          style={{ color, background: `color-mix(in oklab, ${color} 12%, transparent)` }}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
      </div>
      <span className="block text-3xl font-bold tracking-tight tabular-nums">{formatNumber(value)}</span>
      {trend}
    </Link>
  );
}

function Change({ now, before }) {
  const difference = now - before;
  if (difference === 0) return null;
  const Arrow = difference > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn('inline-flex items-center text-2xs font-semibold', difference > 0 ? 'text-success' : 'text-danger')}>
      <Arrow className="size-3" aria-hidden />
      {formatNumber(Math.abs(difference))}
      <span className="sr-only">{difference > 0 ? ' more' : ' fewer'} than the period before</span>
    </span>
  );
}

function Activity({ series, days, onDays }) {
  const [only, setOnly] = useState(null);
  const { current, previous } = periods(series, days);

  return (
    <Section
      dense
      title="Activity trend"
      description={`Last ${days} days, compared with the ${days} before`}
      actions={<Segmented options={RANGES} value={days} onChange={onDays} />}
      className="min-w-0 lg:col-span-2"
    >
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show one or all">
        {MEASURES.map((item) => {
          const now = sum(current, item.field);
          return (
            <button
              key={item.field}
              type="button"
              aria-pressed={only === item.field}
              title={only === item.field ? 'Show all' : `Show only ${item.title.toLowerCase()}`}
              onClick={() => setOnly(only === item.field ? null : item.field)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-[background-color,opacity]',
                only === item.field ? 'border-line-strong bg-surface-2' : 'hover:bg-surface-2/60',
                only && only !== item.field && 'opacity-55',
              )}
            >
              <span className="size-2 rounded-sm" style={{ background: item.color }} aria-hidden />
              <span className="text-muted">{item.title}</span>
              <b className="font-semibold tabular-nums">{formatNumber(now)}</b>
              <Change now={now} before={sum(previous, item.field)} />
            </button>
          );
        })}
      </div>
      <TrendAreaChart data={current} series={only ? MEASURES.filter((item) => item.field === only) : MEASURES} />
      <DailyTable data={current} columns={MEASURES} />
    </Section>
  );
}

function Share({ series, days }) {
  const { current } = periods(series, days);
  const parts = MEASURES.map((item) => ({ ...item, value: sum(current, item.field) }));

  return (
    <Section dense title="Activity mix" description={`Share of the last ${days} days`} className="min-w-0">
      <Donut parts={parts} caption="actions" />
    </Section>
  );
}

function StatusRow({ icon: Icon, label, value, badge, action, to }) {
  return (
    <li className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-surface-2 text-muted">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center justify-between gap-2 text-xs text-muted">
          {label}
          {to && (
            <Link to={to} className="shrink-0 font-medium text-accent hover:underline">
              {action}
            </Link>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-medium">
          <span className="min-w-0 break-all">{value}</span>
          {badge}
        </p>
      </div>
    </li>
  );
}

function SiteStatus({ data }) {
  const { data: me } = useMe();
  const isOwner = me.role === 'owner';
  const { storage, liveResume, emailOn, totals } = data;
  const isDrive = storage.driver === 'drive';
  const percent = storage.limit ? Math.min((storage.usage / storage.limit) * 100, 100) : 0;
  const fill = percent > 90 ? 'bg-danger' : percent > 75 ? 'bg-warning' : 'bg-accent';

  return (
    <Section dense title="Your site">
      <ul className="divide-y">
        <StatusRow
          icon={FileText}
          label="Resume visitors download"
          value={liveResume ?? 'None shown'}
          badge={<Badge tone={liveResume ? 'success' : 'warning'}>{liveResume ? 'Live' : 'Hidden'}</Badge>}
          to="/resume"
          action={liveResume ? 'Change' : 'Turn one on'}
        />
        <StatusRow
          icon={FolderKanban}
          label="Projects on the site"
          value={`${formatNumber(totals.published)} of ${formatNumber(totals.projects)}`}
          badge={totals.drafts > 0 && <Badge>{totals.drafts} {totals.drafts === 1 ? 'draft' : 'drafts'}</Badge>}
          to="/projects"
          action="Manage"
        />
        <StatusRow
          icon={HardDrive}
          label="File storage"
          value={!storage.ok ? 'Not connected' : isDrive ? 'Google Drive' : 'Local folder'}
          badge={
            <>
              <Badge tone={storage.ok ? 'success' : 'danger'}>{storage.ok ? 'Working' : 'Problem'}</Badge>
              {isDrive && storage.limit > 0 && (
                <span className="block w-full">
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-accent-soft">
                    <span className={cn('block h-full rounded-full', fill)} style={{ width: `${Math.max(percent, 1)}%` }} />
                  </span>
                  <span className="mt-1 block text-2xs font-normal text-muted">
                    {formatBytes(storage.usage)} of {formatBytes(storage.limit)} used
                  </span>
                </span>
              )}
            </>
          }
          to={isOwner ? '/integrations?tab=storage' : null}
          action={!storage.ok ? 'Fix it' : isDrive ? 'Manage' : 'Use Google Drive'}
        />
        <StatusRow
          icon={Mail}
          label="Email"
          value={emailOn ? 'Sending is set up' : 'Not set up'}
          badge={<Badge tone={emailOn ? 'success' : 'warning'}>{emailOn ? 'On' : 'Off'}</Badge>}
          to={isOwner ? '/integrations?tab=email' : null}
          action={emailOn ? 'Manage' : 'Set up'}
        />
      </ul>
    </Section>
  );
}

const RECENT_TABS = [
  { value: 'messages', label: 'Recent messages' },
  { value: 'projects', label: 'Top projects' },
];

function RecentActivityTable({ recentMessages, topProjects }) {
  const [tab, setTab] = useState('messages');
  const mostViews = Math.max(...topProjects.map((project) => project.views), 1);

  return (
    <Section
      dense
      title="Recent activity"
      actions={
        <div className="flex items-center gap-3">
          <Segmented options={RECENT_TABS} value={tab} onChange={setTab} />
          <Link to={tab === 'messages' ? '/messages' : '/projects'} className="text-xs font-medium text-accent hover:underline">
            View all
          </Link>
        </div>
      }
      className="min-w-0 lg:col-span-2"
    >
      {tab === 'messages' ? (
        !recentMessages.length ? (
          <p className="py-6 text-center text-xs text-muted">No messages yet. They arrive from your contact form.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-112 text-left text-xs">
              <thead className="border-b text-2xs text-muted">
                <tr>
                  <th className="pb-2 font-medium">Sender</th>
                  <th className="pb-2 font-medium">Message</th>
                  <th className="pb-2 font-medium">Received</th>
                  <th className="pb-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentMessages.map((message) => (
                  <tr key={message.id} className="group hover:bg-surface-2/60">
                    <td className="py-2.5 pr-3">
                      <Link to={`/messages?open=${message.id}`} className="flex items-center gap-2 font-medium group-hover:text-accent">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-2xs font-semibold text-accent">
                          {message.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="truncate">{message.name}</span>
                      </Link>
                    </td>
                    <td className="w-full max-w-0 truncate py-2.5 pr-3 text-muted">{message.subject || message.message}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-muted">{timeAgo(message.createdAt)}</td>
                    <td className="py-2.5 text-right">
                      <Badge tone={message.isRead ? 'success' : 'accent'}>{message.isRead ? 'Read' : 'Unread'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : !topProjects.length ? (
        <p className="py-6 text-center text-xs text-muted">No projects yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-112 text-left text-xs">
            <thead className="border-b text-2xs text-muted">
              <tr>
                <th className="pb-2 font-medium">Project</th>
                <th className="pb-2 font-medium">Views</th>
                <th className="pb-2 font-medium">Popularity</th>
                <th className="pb-2 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {topProjects.map((project) => (
                <tr key={project.id} className="group hover:bg-surface-2/60">
                  <td className="py-2.5 pr-3">
                    <Link to={`/projects/${project.id}`} className="flex items-center gap-2.5 font-medium group-hover:text-accent">
                      <span className="grid h-7 w-9 shrink-0 place-items-center overflow-hidden rounded bg-surface-2 text-muted">
                        {project.cover ? <img src={project.cover.thumb} alt="" className="size-full object-cover" /> : <ImageOff className="size-3.5" />}
                      </span>
                      <span className="truncate">{project.title}</span>
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold tabular-nums">{formatNumber(project.views)}</td>
                  <td className="w-28 py-2.5 pr-3">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${(project.views / mostViews) * 100}%` }} />
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <Badge tone={project.status === 'published' ? 'success' : 'warning'}>
                      {project.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Overview({ data }) {
  const [days, setDays] = useState(14);
  const { totals, series, recentMessages, topProjects, setup, content } = data;
  const { current, previous } = periods(series, days);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          to="/projects"
          icon={Eye}
          color="var(--chart-1)"
          label="Project views"
          value={totals.projectViews}
          trend={<PeriodTrend now={sum(current, 'projectViews')} before={sum(previous, 'projectViews')} days={days} />}
        />
        <Stat
          to="/resume"
          icon={Download}
          color="var(--chart-2)"
          label="Resume downloads"
          value={totals.resumeDownloads}
          trend={<PeriodTrend now={sum(current, 'resumeDownloads')} before={sum(previous, 'resumeDownloads')} days={days} />}
        />
        <Stat
          to="/messages"
          icon={MessageSquare}
          color="var(--chart-3)"
          label="Messages"
          value={totals.messages}
          trend={
            totals.unread > 0 ? (
              <span className="inline-flex items-center gap-1 text-2xs font-semibold text-accent">
                {formatNumber(totals.unread)} unread
              </span>
            ) : (
              <PeriodTrend now={sum(current, 'messages')} before={sum(previous, 'messages')} days={days} fallback="Nothing unread" />
            )
          }
        />
        <Stat
          to="/projects"
          icon={FolderKanban}
          label="Published projects"
          value={totals.published}
          trend={
            <span className="block truncate text-2xs text-muted">
              {formatNumber(totals.drafts)} {totals.drafts === 1 ? 'draft' : 'drafts'} · {formatNumber(totals.projects)} total
            </span>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Activity series={series} days={days} onDays={setDays} />
        <Share series={series} days={days} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section dense title="Weekly activity" description="Last 7 days (views, resumes & messages)" className="flex min-w-0 flex-col">
          <WeeklyBars data={series} measures={MEASURES} />
        </Section>
        <RecentActivityTable recentMessages={recentMessages} topProjects={topProjects} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Completeness setup={setup} content={content} />
        <Section dense title="Content on your site" description="Press a column to open that page" className="flex min-w-0 flex-col">
          <CategoryColumns items={CONTENT.map((item) => ({ ...item, value: content[item.key] }))} />
        </Section>
        <SiteStatus data={data} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: me } = useMe();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/admin/dashboard') });
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const header = (
    <PageHeader
      title="Dashboard"
      description={`Welcome back, ${me.name}. ${today}.`}
      actions={
        <Link to="/projects/new" className={buttonClass()}>
          <Plus className="size-4" /> New project
        </Link>
      }
    />
  );

  if (isPending) {
    return (
      <>
        {header}
        <Skeleton className="h-22" />
        <Skeleton className="mt-3 h-72" />
        <Skeleton className="mt-3 h-52" />
      </>
    );
  }
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <>
      {header}
      <Overview data={data} />
    </>
  );
}
