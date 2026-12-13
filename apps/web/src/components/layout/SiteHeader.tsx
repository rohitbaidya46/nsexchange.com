import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useLogout, useSession } from '@/features/auth/session';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { LanguageSwitcher } from './LanguageSwitcher';

const NAV = [
  { to: '/markets', label: 'Markets' },
  { to: '/trade/BTC-INR', label: 'Trade', match: '/trade' },
  { to: '/fees', label: 'Fees' },
  { to: '/api', label: 'API' },
  { to: '/support', label: 'Support' },
];
const AUTH_NAV = [
  { to: '/wallet', label: 'Wallet' },
  { to: '/history', label: 'History' },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { data: user } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const items = user ? [...NAV.slice(0, 2), ...AUTH_NAV, ...NAV.slice(2)] : NAV;

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-muted', isActive ? 'text-foreground' : 'text-muted-foreground');

  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="container flex h-16 items-center gap-4">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} className={linkCls}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <ThemeToggle />
          {user ? (
            <>
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <Link to="/account">
                  <UserIcon className="h-4 w-4" aria-hidden /> Account
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:inline-flex"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden /> Log out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <Link to="/login">Log in</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to="/signup">Sign up</Link>
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </Button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t lg:hidden">
          <ul className="container flex flex-col py-2">
            {items.map((i) => (
              <li key={i.to}>
                <NavLink to={i.to} className={linkCls} onClick={() => setOpen(false)}>
                  {i.label}
                </NavLink>
              </li>
            ))}
            {user ? (
              <>
                <li>
                  <NavLink to="/account" className={linkCls} onClick={() => setOpen(false)}>
                    Account
                  </NavLink>
                </li>
                <li>
                  <button
                    className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted"
                    onClick={async () => {
                      setOpen(false);
                      await logout();
                      navigate('/');
                    }}
                  >
                    Log out
                  </button>
                </li>
              </>
            ) : (
              <li>
                <NavLink to="/login" className={linkCls} onClick={() => setOpen(false)}>
                  Log in
                </NavLink>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
