import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

/**
 * App shell. After client-side navigation, focus moves to the new page's <h1> so keyboard and
 * screen-reader users start at the top of the new content (the first load keeps the browser default).
 */
export function Layout() {
  const { pathname } = useLocation();
  // Compare paths rather than counting renders, so StrictMode's double effect run doesn't steal focus on load.
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="brand">
            <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
              <circle cx="32" cy="36" r="18" fill="none" stroke="currentColor" strokeWidth="5" />
              <path d="M32 36V25M27 10h10M32 10v8" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">Splits</span>
            <span className="brand-tag">Training log</span>
          </Link>
          <nav aria-label="Main">
            <ul className="nav-list">
              <li>
                <NavLink to="/" end className="nav-link">
                  Log
                </NavLink>
              </li>
              <li>
                <NavLink to="/athletes" className="nav-link">
                  Athletes
                </NavLink>
              </li>
              <li>
                <NavLink to="/sessions/new" className="nav-link nav-cta">
                  <span aria-hidden="true">+</span>Log a session
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>
          Splits is a MERN demo: MongoDB, Express 5, React 19 and Node, written in TypeScript.{' '}
          <a href="https://github.com/natelandon/mern-exercise-tracker">Source on GitHub</a>
        </p>
      </footer>
    </>
  );
}
