import resumeJson from './resume.json';

export interface ResumeHighlightGroup {
  label?: string;
  items: string[];
}

export interface ResumeContact {
  label: string;
  href?: string;
}

export interface ResumeJob {
  name: string;
  position: string;
  startDate: string;
  endDate?: string | undefined;
  description?: string | undefined;
  highlights: ResumeHighlightGroup[];
}

export interface ResumeEducation {
  institution: string;
  area: string;
  studyType: string;
  startDate: string;
  endDate?: string | undefined;
}

export interface ResumeProfile {
  network: string;
  username: string;
  url: string;
}

export interface ResumeData {
  name: string;
  label: string;
  birthDate?: string | undefined;
  image: string;
  email: string;
  phone: string;
  url: string;
  location: string;
  summary: string[];
  contacts: ResumeContact[];
  profiles: ResumeProfile[];
  education: ResumeEducation[];
  work: ResumeJob[];
}

const HTTP_PROTOCOL = /^https?:\/\//;
const PERIOD_LINE = /^(.+时期)：([\S\s]+)$/;
const TRAILING_SLASH = /\/$/;

export function displayUrl(url: string) {
  return url.replace(HTTP_PROTOCOL, '').replace(TRAILING_SLASH, '');
}

export function resumePageUrl(siteUrl: string) {
  return new URL('/resume', siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`).href;
}

export function formatResumeRange(startDate: string, endDate?: string) {
  const start = formatResumeDate(startDate);
  return `${start} - ${endDate ? formatResumeDate(endDate) : '至今'}`;
}

export function groupHighlights(highlights: string[]): ResumeHighlightGroup[] {
  const groups: ResumeHighlightGroup[] = [];

  for (const line of highlights) {
    const matched = PERIOD_LINE.exec(line);
    const label = matched?.[1];
    const text = matched?.[2];
    const last = groups.at(-1);

    if (!label || !text) {
      if (last && last.label === undefined)
        last.items.push(line);
      else
        groups.push({ items: [line] });
      continue;
    }

    if (last?.label === label)
      last.items.push(text);
    else
      groups.push({ items: [text], label });
  }

  return groups;
}

export function summaryLines(summary: readonly string[] | string) {
  const source = typeof summary === 'string' ? [summary] : summary;
  return source.flatMap(line => line.split('\n')).map(line => line.trim()).filter(Boolean);
}

export function getResume(): ResumeData {
  const { basics, education, work } = resumeJson;
  const { birthDate, email, image, label, location, name, phone, profiles, summary, url } = basics;

  return {
    birthDate,
    contacts: [
      { href: `tel:${phone}`, label: phone },
      { href: `mailto:${email}`, label: email },
      { label: location.city },
      { href: url, label: displayUrl(url) },
      ...profiles.map(profile => ({
        href: profile.url,
        label: displayUrl(profile.url),
      })),
    ],
    education: education.map(item => ({
      area: item.area,
      endDate: item.endDate,
      institution: item.institution,
      startDate: item.startDate,
      studyType: item.studyType,
    })),
    email,
    image,
    label,
    location: location.city,
    name,
    phone,
    profiles: profiles.map(profile => ({
      network: profile.network,
      url: profile.url,
      username: profile.username,
    })),
    summary: summaryLines(summary),
    url,
    work: work.map(item => ({
      description: 'description' in item ? item.description : undefined,
      endDate: item.endDate,
      highlights: 'highlights' in item ? groupHighlights(item.highlights) : [],
      name: item.name,
      position: item.position,
      startDate: item.startDate,
    })),
  };
}

export function formatResumeDate(value: string) {
  const [year, month, day] = value.split('-');
  if (!year)
    return value;
  return [year, month, day].filter(Boolean).join('.');
}
