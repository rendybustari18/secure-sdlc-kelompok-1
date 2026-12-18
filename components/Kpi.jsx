export default function Kpi({ n, label, href, hot }) {
  return <a className={'kpi' + (hot ? ' hot' : '')} href={href}><b>{n}</b><span>{label}</span></a>;
}
