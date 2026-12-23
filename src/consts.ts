export const SITE_TITLE = 'kaleidoscope416';
export const SITE_DESCRIPTION =
  'Personal notes and technical essays by kaleidoscope416.';
export const SITE_DESCRIPTION_ZH =
  'kaleidoscope416 的个人笔记与技术文章。';
export const SITE_URL =
  process.env.SITE_URL || 'https://kaleidoscope416.github.io';
export const SITE_AVATAR = `${SITE_URL.replace(/\/$/, '')}/favicon.png?v=2`;

export const PORTRAIT: { light: string; dark?: string } | undefined = {
  light: '/portrait-light.webp?v=2',
  dark: '/portrait-dark.webp?v=2',
};

export const LINKS: { label: string; labelZh?: string; href: string }[] = [
  { label: 'GitHub', href: 'https://github.com/kaleidoscope416' },
  { label: 'Links', labelZh: '友链', href: '/links/' },
];
