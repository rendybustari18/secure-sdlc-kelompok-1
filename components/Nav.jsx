'use client';
import { usePathname } from 'next/navigation';
import { MENU, ROLE } from '@/lib/format';

export default function Nav({ role }) {
  const path = usePathname();
  const items = MENU[role] || [];
  const active = (href) => href === items[0][0] ? path === href : path.startsWith(href);
  return (
    <nav className="side" aria-label="Menu">
      <div className="role">{ROLE[role]}</div>
      {items.map(([href, label]) => (
        <a key={href} className="nav" href={href} aria-current={active(href) ? 'page' : undefined}>{label}</a>
      ))}
    </nav>
  );
}
