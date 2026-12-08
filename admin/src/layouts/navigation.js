import {
  Award,
  Bell,
  Bot,
  Briefcase,
  CircleUser,
  FileText,
  FolderKanban,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Mail,
  MessageSquareQuote,
  Plug,
  Settings,
  Share2,
  Sparkles,
  Users,
  UserRound,
} from 'lucide-react';

export const NAVIGATION = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/messages', label: 'Messages', icon: Mail, badge: 'messages' },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    title: 'Content',
    items: [
      { to: '/profile', label: 'Profile', icon: UserRound },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/skills', label: 'Skills', icon: Sparkles },
      { to: '/experience', label: 'Experience', icon: Briefcase },
      { to: '/education', label: 'Education', icon: GraduationCap },
      { to: '/services', label: 'Services', icon: Layers },
      { to: '/certificates', label: 'Certificates', icon: Award },
      { to: '/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
      { to: '/resume', label: 'Resume', icon: FileText },
      { to: '/social-links', label: 'Social links', icon: Share2 },
    ],
  },
  {
    title: 'Manage',
    items: [
      { to: '/settings', label: 'Site settings', icon: Settings },
      { to: '/integrations', label: 'Integrations', icon: Plug, ownerOnly: true },
      { to: '/ai-access', label: 'AI access', icon: Bot, ownerOnly: true },
      { to: '/account', label: 'My account', icon: CircleUser },
      { to: '/users', label: 'Admin users', icon: Users, ownerOnly: true },
    ],
  },
];
