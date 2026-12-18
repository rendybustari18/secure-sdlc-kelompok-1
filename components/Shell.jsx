import Header from './Header';
import Nav from './Nav';
import { simEnabled } from '@/lib/session';

export default function Shell({ user, children }) {
  return (
    <>
      <Header user={user} sim={simEnabled()} />
      <div className="wrap">
        <Nav role={user.role} />
        <main className="main">
          {children}
          <p className="foot">Data fiktif untuk latihan Secure SDLC Kelompok 2. Waktu dalam WIB.</p>
        </main>
      </div>
    </>
  );
}
