export interface PlatformDefinition {
  key: string;
  name: string;
  short: string;
  logo: string;
  color: string;
  url: string;
  automatic: boolean;
  handleLabel?: string;
  note: string;
}

export const PLATFORMS: PlatformDefinition[] = [
  {
    key: 'leetcode',
    name: 'LeetCode',
    short: 'LC',
    logo: '/logos/leetcode.svg',
    color: '#e09b2d',
    url: 'https://leetcode.com',
    automatic: true,
    handleLabel: 'LeetCode username',
    note: 'Automatic verified sync of total solved, streak, and active days from LeetCode’s official public profile calendar and stats; manual logging always works.',
  },
  {
    key: 'geeksforgeeks',
    name: 'GeeksforGeeks',
    short: 'GFG',
    logo: '/logos/geeksforgeeks.svg',
    color: '#2f9e44',
    url: 'https://www.geeksforgeeks.org',
    automatic: true,
    handleLabel: 'GeeksforGeeks username',
    note: 'Automatic verified sync of problems solved and coding score from your public GeeksforGeeks profile; manual logging always works.',
  },
  {
    key: 'codechef',
    name: 'CodeChef',
    short: 'CC',
    logo: '/logos/codechef.svg',
    color: '#6b4423',
    url: 'https://www.codechef.com',
    automatic: true,
    handleLabel: 'CodeChef username',
    note: 'Automatic verified sync of problems solved, contests participated, and rank from your public CodeChef profile; manual logging always works.',
  },
  {
    key: 'codeforces',
    name: 'Codeforces',
    short: 'CF',
    logo: '/logos/codeforces.svg',
    color: '#3d6ea8',
    url: 'https://codeforces.com',
    automatic: true,
    handleLabel: 'Codeforces handle',
    note: 'Automatic verified sync via the official public Codeforces API (accepted submissions).',
  },
  {
    key: 'hackerrank',
    name: 'HackerRank',
    short: 'HR',
    logo: '/logos/hackerrank.svg',
    color: '#2eab5b',
    url: 'https://www.hackerrank.com',
    automatic: false,
    handleLabel: 'HackerRank username',
    note: 'Manual progress logging (no official public activity API).',
  },
  {
    key: 'atcoder',
    name: 'AtCoder',
    short: 'AC',
    logo: '/logos/atcoder.svg',
    color: '#2563a8',
    url: 'https://atcoder.jp',
    automatic: false,
    handleLabel: 'AtCoder username',
    note: 'Manual progress logging (no official public activity API).',
  },
  {
    key: 'codingninjas',
    name: 'Coding Ninjas',
    short: 'CN',
    logo: '/logos/codingninjas.svg',
    color: '#7c4dff',
    url: 'https://www.codingninjas.com',
    automatic: false,
    note: 'Manual progress logging (no official public activity API).',
  },
  {
    key: 'hackerearth',
    name: 'HackerEarth',
    short: 'HE',
    logo: '/logos/hackerearth.svg',
    color: '#25639f',
    url: 'https://www.hackerearth.com',
    automatic: false,
    handleLabel: 'HackerEarth username',
    note: 'Manual progress logging (no official public activity API).',
  },
  {
    key: 'other',
    name: 'Other',
    short: '✎',
    logo: '/logos/other.svg',
    color: '#6f5a9e',
    url: '',
    automatic: false,
    note: 'Add any custom coding platform URL and track progress manually.',
  },
];

export function getPlatform(key: string): PlatformDefinition | undefined {
  return PLATFORMS.find((p) => p.key === key);
}
