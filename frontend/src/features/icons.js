import {
  ChartColumn,
  Cloud,
  Code,
  Database,
  Globe,
  Palette,
  PenTool,
  Rocket,
  Server,
  Shield,
  Smartphone,
  Wrench,
} from 'lucide-react';
import {
  FaBehance,
  FaDev,
  FaDiscord,
  FaDribbble,
  FaEnvelope,
  FaFacebook,
  FaGithub,
  FaGlobe,
  FaHackerrank,
  FaInstagram,
  FaJava,
  FaLinkedin,
  FaMedium,
  FaStackOverflow,
  FaTelegram,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from 'react-icons/fa6';
import * as Si from './techIcons.js';

export const SOCIAL = {
  github: { label: 'GitHub', icon: FaGithub, color: 'var(--ink)', on: 'var(--bg)' },
  linkedin: { label: 'LinkedIn', icon: FaLinkedin, color: '#0a66c2' },
  x: { label: 'X (Twitter)', icon: FaXTwitter, color: 'var(--ink)', on: 'var(--bg)' },
  instagram: { label: 'Instagram', icon: FaInstagram, color: '#e1306c', fill: 'linear-gradient(45deg, #f09433, #dc2743 50%, #bc1888)' },
  facebook: { label: 'Facebook', icon: FaFacebook, color: '#0866ff' },
  youtube: { label: 'YouTube', icon: FaYoutube, color: '#ff0000' },
  whatsapp: { label: 'WhatsApp', icon: FaWhatsapp, color: '#1da851' },
  telegram: { label: 'Telegram', icon: FaTelegram, color: '#229ed9' },
  discord: { label: 'Discord', icon: FaDiscord, color: '#5865f2' },
  medium: { label: 'Medium', icon: FaMedium, color: 'var(--ink)', on: 'var(--bg)' },
  devto: { label: 'DEV', icon: FaDev, color: 'var(--ink)', on: 'var(--bg)' },
  stackoverflow: { label: 'Stack Overflow', icon: FaStackOverflow, color: '#e8710a' },
  leetcode: { label: 'LeetCode', icon: Si.SiLeetcode, color: '#d98a00' },
  hackerrank: { label: 'HackerRank', icon: FaHackerrank, color: '#00a04a' },
  behance: { label: 'Behance', icon: FaBehance, color: '#1769ff' },
  dribbble: { label: 'Dribbble', icon: FaDribbble, color: '#ea4c89' },
  email: { label: 'Email', icon: FaEnvelope, color: '#ea4335' },
  website: { label: 'Website', icon: FaGlobe, color: 'var(--accent)', on: 'var(--accent-ink)' },
};

// keys match the icon picker in the admin panel
export const SERVICE_ICONS = {
  code: Code,
  palette: Palette,
  rocket: Rocket,
  smartphone: Smartphone,
  database: Database,
  server: Server,
  cloud: Cloud,
  shield: Shield,
  pen: PenTool,
  chart: ChartColumn,
  globe: Globe,
  wrench: Wrench,
};

const TECH = {
  react: Si.SiReact, reactjs: Si.SiReact, reactnative: Si.SiReact, node: Si.SiNodedotjs, nodejs: Si.SiNodedotjs,
  express: Si.SiExpress, expressjs: Si.SiExpress, mongodb: Si.SiMongodb, mongo: Si.SiMongodb, mongoose: Si.SiMongodb,
  javascript: Si.SiJavascript, js: Si.SiJavascript, typescript: Si.SiTypescript, tailwind: Si.SiTailwindcss,
  tailwindcss: Si.SiTailwindcss, html: Si.SiHtml5, html5: Si.SiHtml5, css: Si.SiCss, css3: Si.SiCss, git: Si.SiGit,
  github: Si.SiGithub, docker: Si.SiDocker, postman: Si.SiPostman, figma: Si.SiFigma, python: Si.SiPython,
  php: Si.SiPhp, mysql: Si.SiMysql, postgresql: Si.SiPostgresql, postgres: Si.SiPostgresql, redis: Si.SiRedis,
  firebase: Si.SiFirebase, nextjs: Si.SiNextdotjs, next: Si.SiNextdotjs, vue: Si.SiVuedotjs, vuejs: Si.SiVuedotjs,
  angular: Si.SiAngular, svelte: Si.SiSvelte, bootstrap: Si.SiBootstrap, sass: Si.SiSass, scss: Si.SiSass,
  redux: Si.SiRedux, graphql: Si.SiGraphql, socketio: Si.SiSocketdotio, linux: Si.SiLinux, nginx: Si.SiNginx,
  kubernetes: Si.SiKubernetes, vercel: Si.SiVercel, netlify: Si.SiNetlify, render: Si.SiRender,
  cloudinary: Si.SiCloudinary, jest: Si.SiJest, vite: Si.SiVite, webpack: Si.SiWebpack, npm: Si.SiNpm,
  c: Si.SiC, cplusplus: Si.SiCplusplus, java: FaJava, springboot: Si.SiSpringboot, django: Si.SiDjango,
  flask: Si.SiFlask, laravel: Si.SiLaravel, wordpress: Si.SiWordpress, flutter: Si.SiFlutter, dart: Si.SiDart,
  kotlin: Si.SiKotlin, swift: Si.SiSwift, android: Si.SiAndroid, jwt: Si.SiJsonwebtokens, prisma: Si.SiPrisma,
  supabase: Si.SiSupabase, googledrive: Si.SiGoogledrive, materialui: Si.SiMui, mui: Si.SiMui,
  shadcnui: Si.SiShadcnui, framermotion: Si.SiFramer, jquery: Si.SiJquery,
};

/** Picks a logo from the skill name; unknown names get a generic code icon. */
export function techIcon(name = '') {
  const key = name.toLowerCase().replace(/\+\+/g, 'plusplus').replace(/[^a-z0-9]/g, '');
  return TECH[key] ?? Code;
}
