import { useState, useCallback, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Bookmark, LogOut, Loader2 } from 'lucide-react';
import type { GeneratorType, SavedItem } from './types';
import { useAuth } from './contexts/AuthContext';
import HomeView from './components/HomeView';
import GeneratorView from './components/GeneratorView';
import SavedView from './components/SavedView';
import LoginView from './components/LoginView';
import Logo from './components/Logo';

type View =
  | { name: 'home' }
  | { name: 'generator'; type: GeneratorType }
  | { name: 'saved' };

const STORAGE_KEY = 'sparkmeme:saved';

function loadSaved(): SavedItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SavedItem[];
  } catch {
    // localStorage may be unavailable
  }
  return [];
}

function HeaderAuth() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!user) {
    return (
      <button
        onClick={() => navigate('/login')}
        className="px-4 py-1.5 text-xs font-medium rounded-full bg-white text-black hover:bg-neutral-200 transition-colors duration-150"
      >
        Log in
      </button>
    );
  }

  const email = user.email ?? '';
  const letter = (email[0] ?? '?').toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        className="w-8 h-8 rounded-full bg-white text-black text-xs font-bold flex items-center justify-center hover:opacity-80 transition-opacity duration-150"
      >
        {letter}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-52 bg-black border border-neutral-700 rounded-xl overflow-hidden animate-fade-in z-50">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-800">
            <span className="w-7 h-7 rounded-full bg-white text-black text-xs font-bold flex items-center justify-center flex-shrink-0">
              {letter}
            </span>
            <p className="text-xs text-white truncate" title={email}>
              {email}
            </p>
          </div>
          <button
            onClick={async () => {
              setSigningOut(true);
              try {
                await signOut();
                setOpen(false);
                navigate('/');
              } finally {
                setSigningOut(false);
              }
            }}
            className="w-full flex items-center gap-2 px-4 py-3 text-xs text-neutral-300 hover:text-white hover:bg-neutral-900 transition-colors duration-150 disabled:opacity-50"
            disabled={signingOut}
          >
            {signingOut ? (
              <Loader2 size={13} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <LogOut size={13} strokeWidth={1.5} />
            )}
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

function LoginPrompt({ onGoLogin, onClose }: { onGoLogin: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/70 animate-fade-in">
      <div className="w-full max-w-sm bg-black border border-neutral-700 rounded-2xl p-8 text-center">
        <h3 className="font-display text-2xl font-extrabold tracking-tight lowercase text-white leading-none">
          log in to continue
        </h3>
        <p className="text-xs text-neutral-400 mt-3 leading-relaxed">
          Create a free account or log in to run the generators.
        </p>
        <div className="flex flex-col gap-2 mt-6">
          <button
            onClick={onGoLogin}
            className="py-2.5 text-sm font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 transition-colors duration-150"
          >
            go to log in
          </button>
          <button
            onClick={onClose}
            className="py-2.5 text-xs text-neutral-400 hover:text-white transition-colors duration-150"
          >
            not now
          </button>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [savedItems, setSavedItems] = useState<SavedItem[]>(loadSaved);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const persist = useCallback((items: SavedItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, []);

  const handleNavigate = useCallback(
    (type: GeneratorType) => {
      if (!user) {
        setShowLoginPrompt(true);
        return;
      }
      setView({ name: 'generator', type });
    },
    [user]
  );

  const handleBack = useCallback(() => {
    setView({ name: 'home' });
    navigate('/');
  }, [navigate]);

  const handleSave = useCallback(
    (item: SavedItem) => {
      setSavedItems((prev) => {
        const next = [item, ...prev];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const handleRemove = useCallback(
    (id: string) => {
      setSavedItems((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const goHome = useCallback(() => {
    setView({ name: 'home' });
    navigate('/');
  }, [navigate]);

  const goSaved = useCallback(() => {
    setView({ name: 'saved' });
    navigate('/saved');
  }, [navigate]);

  const onLoginPage = location.pathname === '/login';

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Header */}
      <header className="border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between">
          <button
            onClick={goHome}
            className="flex items-center gap-2 text-sm font-medium text-black hover:opacity-70 transition-opacity"
          >
            <Logo size={32} />
            <span className="font-display text-base font-extrabold tracking-tight lowercase">
              sparkmeme
            </span>
          </button>

          <div className="flex items-center gap-5">
            {!onLoginPage && (
              <button
                onClick={goSaved}
                className={`flex items-center gap-1.5 text-xs transition-colors duration-150 ${
                  view.name === 'saved'
                    ? 'text-black'
                    : 'text-gray-500 hover:text-black'
                }`}
              >
                <Bookmark size={14} strokeWidth={1.5} />
                Saved
                {savedItems.length > 0 && (
                  <span className="text-gray-400">{savedItems.length}</span>
                )}
              </button>
            )}
            {loading ? (
              <div className="w-8 h-8 rounded-full border border-gray-200" />
            ) : (
              <HeaderAuth />
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="py-8 sm:py-12">
        <Routes>
          <Route path="/login" element={<LoginView />} />
          <Route
            path="/saved"
            element={<SavedView items={savedItems} onRemove={handleRemove} />}
          />
          <Route
            path="/"
            element={
              view.name === 'generator' ? (
                <GeneratorView
                  type={view.type}
                  onBack={handleBack}
                  onSave={handleSave}
                />
              ) : (
                <HomeView onNavigate={handleNavigate} />
              )
            }
          />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 mt-auto">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-6">
          <p className="text-xs text-gray-400 text-center">
            SparkMeme — AI inspiration for content creators
          </p>
        </div>
      </footer>

      {showLoginPrompt && (
        <LoginPrompt
          onGoLogin={() => {
            setShowLoginPrompt(false);
            navigate('/login');
          }}
          onClose={() => setShowLoginPrompt(false)}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <AppShell />
  );
}

export default App;
