import Link from 'next/link';
import { useRouter } from 'next/router';

export default function Navbar({ user = null, showProfile = true }) {
  const router = useRouter();

  return (
    <div className="nav-header">
      <h1>
        <Link href="/" className="nav-title">
          SkinMax
        </Link>
      </h1>
      <div className="nav-links">
        <Link 
          href="/" 
          className={`nav-link ${router.pathname === '/' ? 'active' : ''}`}
        >
          Home
        </Link>
        
        {user && showProfile && (
          <Link 
            href="/profile" 
            className={`nav-link ${router.pathname === '/profile' ? 'active' : ''}`}
          >
            Profile
          </Link>
        )}
        
        {user && (
          <>
            <Link 
              href="/trades" 
              className={`nav-link ${router.pathname === '/trades' ? 'active' : ''}`}
            >
              Create Trade
            </Link>
            <Link 
              href="/listings" 
              className={`nav-link ${router.pathname === '/listings' ? 'active' : ''}`}
            >
              Browse Listings
            </Link>
            <Link 
              href="/settings" 
              className={`nav-link ${router.pathname === '/settings' ? 'active' : ''}`}
            >
              Settings
            </Link>
            <a href="http://localhost:3001/logout" className="btn btn-danger">
              Logout
            </a>
          </>
        )}
        
        {!user && (
          <a href="http://localhost:3001/auth/steam" className="btn btn-primary">
            Login with Steam
          </a>
        )}
      </div>
    </div>
  );
}
