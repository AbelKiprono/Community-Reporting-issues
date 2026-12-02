import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Home, FileText, Map, PlusCircle, LogOut, Shield, Menu, Moon, Sun,
} from 'lucide-react';
import { useState } from 'react';
import Footer from './Footer';

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (path) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors text-sm font-medium ${
      location.pathname === path
        ? 'bg-brand-50 text-brand-700'
        : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
    }`;

  return (
    <div className="min-h-screen flex bg-ink-50">
      {/* Sidebar for Admin (Desktop) */}
      {user?.role === 'admin' && (
        <aside className="w-64 bg-white border-r border-ink-200 flex-col hidden md:flex sticky top-0 h-screen">
          <div className="h-16 flex items-center px-6 border-b border-ink-200">
            <Link to="/" className="text-xl font-bold text-ink-900 flex items-center gap-2">
              <Shield className="w-6 h-6 text-brand-600" /> Nyeri Admin
            </Link>
          </div>
          <nav className="flex-1 p-4 space-y-1">
            <Link to="/admin" className={navLinkClass('/admin')}>
              <Home className="w-4 h-4" /> Dashboard
            </Link>
            <Link to="/admin/map" className={navLinkClass('/admin/map')}>
              <Map className="w-4 h-4" /> Issue Map
            </Link>
          </nav>
          <div className="p-4 border-t border-ink-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold">
                {user.fullName.charAt(0)}
              </div>
              <div className="text-sm">
                <p className="font-medium text-ink-900 leading-tight">{user.fullName}</p>
                <p className="text-ink-500 text-xs">Administrator</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-sm text-rose-600 hover:text-rose-700 font-medium w-full px-3 py-2 rounded-lg hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="bg-white border-b border-ink-200 h-16 flex items-center justify-between px-4 md:px-8 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            {user?.role === 'admin' && (
              <button className="md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                <Menu className="w-6 h-6 text-ink-600" />
              </button>
            )}
            <Link to="/" className="text-lg font-bold text-ink-900 md:hidden">
              Nyeri Report
            </Link>
            <div className="hidden md:block">
              {user ? (
                <h2 className="text-lg font-semibold text-ink-800 capitalize">
                  {location.pathname === '/' ? 'Home' : location.pathname.split('/').pop().replace('-', ' ')}
                </h2>
              ) : (
                <Link to="/" className="text-xl font-bold text-ink-900">
                  Nyeri Community Report
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Dark mode toggle — always visible */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-100 transition-colors"
              aria-label="Toggle dark mode"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            {user ? (
              <>
                {user.role === 'citizen' && (
                  <Link
                    to="/report"
                    className="hidden md:flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors shadow-level-1"
                  >
                    <PlusCircle className="w-4 h-4" /> Report Issue
                  </Link>
                )}
                <div className="flex items-center gap-3 pl-3 border-l border-ink-200">
                  <span className="text-sm text-ink-600 hidden md:block">{user.fullName}</span>
                  <button
                    onClick={handleLogout}
                    className="text-ink-400 hover:text-rose-600 transition-colors"
                    aria-label="Sign out"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login" className="text-sm font-medium text-ink-600 hover:text-brand-600">
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors shadow-level-1"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </header>

        {/* Citizen Mobile Nav */}
        {user?.role === 'citizen' && (
          <div className="md:hidden bg-white border-b border-ink-200 flex justify-around p-2 sticky top-16 z-10 shadow-level-1">
            <Link to="/" className={navLinkClass('/')}>
              <Home className="w-4 h-4" /> Home
            </Link>
            <Link to="/report" className={navLinkClass('/report')}>
              <PlusCircle className="w-4 h-4" /> Report
            </Link>
            <Link to="/my-issues" className={navLinkClass('/my-issues')}>
              <FileText className="w-4 h-4" /> Mine
            </Link>
          </div>
        )}

        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}