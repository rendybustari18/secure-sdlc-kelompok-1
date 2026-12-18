import { ROLE } from '@/lib/format';
import { logoutAction } from '@/app/actions';
import Logo from './Logo';


export default function Header({ user, sim }) {
  return (
    <header className="top">
      <a className="brand" href="/"><Logo />Ditekel Mesi</a>
      {sim && <span className="sim">MODE SIMULASI – LINGKUNGAN LATIHAN</span>}
      <span className="sp" />
      {user ? (
        <>
          <div className="who"><b>{user.nama}</b><span>{ROLE[user.role]}{user.dealer_nama ? ' · ' + user.dealer_nama : ''}</span></div>
          <form action={logoutAction}><button className="tb" type="submit">Keluar</button></form>
        </>
      ) : sim ? (
        <a className="tb" href="/simulasi-otp">Panel Simulasi OTP</a>
      ) : null}
    </header>
  );
}
