import { web } from './theme/web';

export type IconName = 'home' | 'gift' | 'scan' | 'history' | 'user' | 'send' | 'receive' | 'wallet'
  | 'bill' | 'phone' | 'search' | 'bell' | 'grid' | 'shield' | 'ticket' | 'chart' | 'refresh' | 'help';
const paths: Record<IconName, string> = {
  home: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9H8a3 3 0 1 1 3-3zm0 0h4a3 3 0 1 0-3-3z',
  scan: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 12h10M9 8h6m-6 8h6',
  history: 'M3 12a9 9 0 1 1 3 7M3 4v8h7m2-5v6l4 2',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2',
  send: 'M3 11 21 3l-8 18-3-8zm7 2L21 3',
  receive: 'M4 4h16v16H4zM12 7v10m-4-4 4 4 4-4',
  wallet: 'M3 7h18v14H3zM3 7V4h15v3m-3 6h6v4h-6z',
  bill: 'M5 3h14v18l-3-2-4 2-4-2-3 2zm3 5h8m-8 4h8m-8 4h4',
  phone: 'M7 2h10v20H7zm3 3h4m-3 14h2',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-2 4 7 7',
  bell: 'M6 10a6 6 0 0 1 12 0v6l2 2H4l2-2zm4 11h4',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  shield: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6zm-5 9 4 4 6-7',
  ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zm9 0v3m0 3v2m0 3v3',
  chart: 'M3 3v18h18M7 16v-4m5 4V6m5 10v-7',
  refresh: 'M20 8a8 8 0 1 0 0 8m0-13v5h-5',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-12-3a3 3 0 0 1 6 0c0 3-3 2-3 5m0 3v.1',
};

export function WebIcon({ name, size = 24, color = web.primary }: { name: IconName; size?: number; color?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
  </svg>;
}

const serviceColors: Record<IconName, [string, string]> = {
  home: ['#E89A24', '#FFF1CD'], gift: ['#DF4B99', '#FFE7F1'], scan: ['#8754D6', '#EFE5FF'],
  history: ['#169D8A', '#DBF6EF'], user: ['#5D80D3', '#EAF0FF'], send: ['#F05A62', '#FFE7E7'],
  receive: ['#199AC9', '#DDF4FF'], wallet: ['#8857D8', '#F0E6FF'], bill: ['#19AAA7', '#DCF8F1'],
  phone: ['#199BC9', '#DFF5FE'], search: ['#7872CE', '#ECEAFF'], bell: ['#E69A28', '#FFF2D3'],
  grid: ['#9692AC', '#F0EEF6'], shield: ['#3C91CE', '#E2F4FF'], ticket: ['#D66BA4', '#FFEAF7'],
  chart: ['#388ECC', '#E1F2FF'], refresh: ['#E98C37', '#FFF0DB'], help: ['#7C6CCD', '#EFE9FF'],
};

/** Original two-tone service glyphs, independent from the reference app assets. */
export function ServiceIcon({ name, size = 44 }: { name: IconName; size?: number }) {
  const [color, light] = serviceColors[name];
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
    <ellipse cx="24" cy="42" rx="15" ry="2.4" fill={light} />
    <rect x="7" y="5" width="34" height="34" rx="12" fill={light} transform="rotate(-7 24 22)" />
    <g transform="translate(7 5) scale(1.42)" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </g>
    <path d="m38 7 1.2 3.3 3.3 1.2-3.3 1.2L38 16l-1.2-3.3-3.3-1.2 3.3-1.2z" fill={name === 'gift' || name === 'ticket' ? '#FFB63E' : color} />
  </svg>;
}
