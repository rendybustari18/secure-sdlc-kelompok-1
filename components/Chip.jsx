import { STATUS } from '@/lib/format';
export default function Chip({ s }) {
  const [label, color] = STATUS[s] || [s, '#999'];
  return <span className="chip"><i style={{ background: color }} />{label}</span>;
}
