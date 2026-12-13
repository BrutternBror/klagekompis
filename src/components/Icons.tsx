import type { ReactNode } from 'react';
import type { CategoryId } from '../rules/categories';

/** Line icons drawn on a 24×24 grid, in the current text colour. */
function Svg({ size = 22, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const PATHS = {
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </>
  ),
  laptop: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <path d="M2 19h20" />
    </>
  ),
  tablet: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M11 18h2" />
    </>
  ),
  tv: (
    <>
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  appliance: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <path d="M5 9h14M8.5 5.8h.01M8.5 12v3" />
    </>
  ),
  sofa: (
    <>
      <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
      <path d="M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <path d="M6 18v2M18 18v2" />
    </>
  ),
  bike: (
    <>
      <circle cx="6" cy="16" r="3.5" />
      <circle cx="18" cy="16" r="3.5" />
      <path d="M6 16l4-7h5l3 7M10 9l3 7M14 5.5h2.5" />
    </>
  ),
  scooter: (
    <>
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M8.5 18h7M16 4h2l-2.5 14" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  gamepad: (
    <>
      <path d="M7 8h10a4 4 0 0 1 4 4.5l-.5 3a2.5 2.5 0 0 1-4.3 1.3L15 15H9l-1.2 1.8a2.5 2.5 0 0 1-4.3-1.3l-.5-3A4 4 0 0 1 7 8z" />
      <path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />
    </>
  ),
  hammer: (
    <>
      <path d="M14 6l4 4M4 20l9-9" />
      <path d="M11 4l3-1 7 7-1 3-3-3-3 3-3-3 3-3z" />
    </>
  ),
  speaker: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <circle cx="12" cy="14" r="3.5" />
      <path d="M12 6.5h.01" />
    </>
  ),
  headphones: (
    <>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </>
  ),
  watch: (
    <>
      <rect x="6.5" y="6.5" width="11" height="11" rx="3" />
      <path d="M9 6.5l.5-4h5l.5 4M9 17.5l.5 4h5l.5-4M12 10v2l1.5 1" />
    </>
  ),
  kitchen: (
    <>
      <path d="M8 3h8l-1 9H9z" />
      <path d="M7 15a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6H7z" />
      <path d="M11 18h2" />
    </>
  ),
  vacuum: (
    <>
      <path d="M15 3v11" />
      <path d="M15 14H8a3 3 0 0 0-3 3v1h13v-1a3 3 0 0 0-3-3z" />
      <circle cx="7.5" cy="20" r="1" />
      <circle cx="15.5" cy="20" r="1" />
    </>
  ),
  shirt: <path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z" />,
  shoe: <path d="M3 17V8h5l2 3 6 2a5 5 0 0 1 5 4v1H4a1 1 0 0 1-1-1zM3 14h18" />,
  plug: (
    <>
      <path d="M9 2v5M15 2v5" />
      <path d="M6 7h12v4a6 6 0 0 1-12 0z" />
      <path d="M12 17v5" />
    </>
  ),
  box: (
    <>
      <path d="M21 8l-9-5-9 5 9 5z" />
      <path d="M3 8v8l9 5 9-5V8M12 13v8" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1 13H6z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
} as const;

type IconName = keyof typeof PATHS;

const CATEGORY_ICON: Record<CategoryId, IconName> = {
  mobile: 'phone',
  computer: 'laptop',
  tablet: 'tablet',
  tv: 'tv',
  appliance: 'appliance',
  furniture: 'sofa',
  bicycle: 'bike',
  ebike: 'bike',
  e_scooter: 'scooter',
  camera: 'camera',
  game_console: 'gamepad',
  building: 'hammer',
  speakers: 'speaker',
  headphones: 'headphones',
  smartwatch: 'watch',
  kitchen_machine: 'kitchen',
  vacuum: 'vacuum',
  tools: 'hammer',
  clothing: 'shirt',
  shoes: 'shoe',
  accessories: 'plug',
  consumables: 'bag',
  small_electronics: 'plug',
  other: 'box',
};

export function CategoryIcon({ category, size }: { category: CategoryId; size?: number }) {
  return <Svg size={size}>{PATHS[CATEGORY_ICON[category]]}</Svg>;
}

export function ChevronRight({ size = 18 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M9 5l7 7-7 7" />
    </Svg>
  );
}

export function PlusIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" strokeWidth="2.2" />
    </Svg>
  );
}

export function SettingsIcon({ size = 22 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </Svg>
  );
}

export function CheckIcon({ size = 34 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth="2.4" />
    </Svg>
  );
}

export function ReceiptIcon({ size = 34 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </Svg>
  );
}

export function CalendarIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  );
}

export function BellIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </Svg>
  );
}

export function ShieldIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z" />
      <path d="M9 12l2 2 4-4" />
    </Svg>
  );
}
