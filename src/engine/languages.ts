/** Every language the app can test. Add a line here (and a sample) to support another. */
export const LANGUAGES = {
  javascript: { label: 'JavaScript', compiler: '' }, // runs in the browser, function by function
  python: { label: 'Python', compiler: 'cpython-3.13.18' },
  c: { label: 'C', compiler: 'gcc-13.2.0-c' },
  cpp: { label: 'C++', compiler: 'gcc-13.2.0' },
  java: { label: 'Java', compiler: 'openjdk-jdk-21+35' },
} as const;

export type Lang = keyof typeof LANGUAGES;
export type ProgramLang = Exclude<Lang, 'javascript'>;
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && Object.hasOwn(LANGUAGES, v);
