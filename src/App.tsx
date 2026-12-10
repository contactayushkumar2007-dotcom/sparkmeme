import { useState, useCallback, useEffect, useRef } from 'react';
import { Bookmark, Info, Loader2, LogOut, X } from 'lucide-react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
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
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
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
        className="rounded-full bg-[#f4ece4] px-4 py-1.5 text-xs font-medium text-[#0b0908] transition-opacity duration-150 hover:opacity-80"
      >
        log in
      </button>
    );
  }

  const email = user.email ?? '';
  const letter = (email[0] ?? '?').toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((value) => !value)}
        aria-label="Account menu"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4ece4] text-xs font-bold text-[#0b0908] transition-opacity duration-150 hover:opacity-80"
      >
        {letter}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-[rgba(255,240,230,0.08)] bg-[#151210] animate-fade-in">
          <div className="flex items-center gap-3 border-b border-[rgba(255,240,230,0.08)] px-4 py-3">
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#f4ece4] text-xs font-bold text-[#0b0908]">
              {letter}
            </span>
            <p className="truncate text-xs text-[#f4ece4]" title={email}>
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
            className="flex w-full items-center gap-2 px-4 py-3 text-xs text-[#8a7f76] transition-colors duration-150 hover:bg-[#0b0908] hover:text-[#f4ece4] disabled:opacity-50"
            disabled={signingOut}
          >
            {signingOut ? (
              <Loader2 size={13} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <LogOut size={13} strokeWidth={1.5} />
            )}
            log out
          </button>
        </div>
      )}
    </div>
  );
}

function LoginPrompt({ onGoLogin, onClose }: { onGoLogin: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0908]/75 px-4 animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl border border-[rgba(255,240,230,0.08)] bg-[#151210] p-8 text-center">
        <h3 className="font-display text-2xl font-extrabold lowercase leading-none tracking-tight text-[#f4ece4]">
          log in to continue
        </h3>
        <p className="mt-3 text-xs leading-relaxed text-[#8a7f76]">
          create a free account or log in to generate something questionable.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={onGoLogin}
            className="rounded-lg bg-[#f4ece4] py-2.5 text-sm font-semibold text-[#0b0908] transition-opacity duration-150 hover:opacity-80"
          >
            go to log in
          </button>
          <button
            onClick={onClose}
            className="py-2.5 text-xs text-[#8a7f76] transition-colors duration-150 hover:text-[#f4ece4]"
          >
            not now
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="bottom-sheet info-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-it-works-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-heading">
          <div>
            <p className="sheet-kicker">the fine print</p>
            <h2 id="how-it-works-title">how it works</h2>
          </div>
          <button onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="info-grid">
          <div>
            <h3>modes</h3>
            <p><strong>dark jokes</strong> — short, sharp, and a little doomed.</p>
            <p><strong>roast me</strong> — hand over a topic and accept the consequences.</p>
            <p><strong>twisted advice</strong> — useful until the last sentence.</p>
            <p><strong>anti-dad jokes</strong> — familiar structure, worse outlook.</p>
          </div>
          <div>
            <h3>intensity</h3>
            <p><strong>dark</strong> — lightly morbid and playful.</p>
            <p><strong>darker</strong> — bleak, cynical, and sharper.</p>
            <p><strong>pitch black</strong> — existential wit at full power.</p>
          </div>
          <div>
            <h3>content rules</h3>
            <p>dark absurdity is welcome. hate, sexual content, self-harm encouragement, and jokes about real private people are not.</p>
            <p>every result stays short, punchy, shareable, and under 280 characters.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function AppShell() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [savedItems, setSavedItems] = useState<SavedItem[]>(loadSaved);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const { loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isLoginPage = location.pathname === '/login';
  const isChatHome = location.pathname === '/' && view.name === 'home';

  const persist = useCallback((items: SavedItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, []);

  const handleBack = useCallback(() => {
    setView({ name: 'home' });
    navigate('/');
  }, [navigate]);

  const handleSave = useCallback(
    (item: SavedItem) => {
      setSavedItems((previous) => {
        const next = [item, ...previous];
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const handleRemove = useCallback(
    (id: string) => {
      setSavedItems((previous) => {
        const next = previous.filter((item) => item.id !== id);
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

  return (
    <div className={`min-h-screen ${isChatHome ? 'chat-shell' : 'bg-white text-black'}`}>
      {isChatHome && <span className="chat-ember" />}

      <header
        className={`relative z-30 border-b ${
          isChatHome
            ? 'border-[rgba(255,240,230,0.08)] bg-[#0b0908]/60'
            : 'border-gray-100 bg-white'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-8">
          <button
            onClick={goHome}
            className={`flex items-center gap-2 transition-opacity duration-150 hover:opacity-75 ${
              isChatHome ? 'text-[#f4ece4]' : 'text-black'
            }`}
          >
            <Logo size={30} />
            <span className="font-display text-base font-extrabold lowercase tracking-tight">
              sparkmeme
            </span>
          </button>

          <div className="flex items-center gap-4">
            {!isLoginPage && !isChatHome && (
              <button
                onClick={goSaved}
                className="flex items-center gap-1.5 text-xs text-gray-500 transition-colors duration-150 hover:text-black"
              >
                <Bookmark size={14} strokeWidth={1.5} />
                Saved
                {savedItems.length > 0 && <span className="text-gray-400">{savedItems.length}</span>}
              </button>
            )}
            {isChatHome && (
              <button
                onClick={() => setShowInfo(true)}
                aria-label="How it works"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#8a7f76] transition-colors duration-150 hover:bg-[#151210] hover:text-[#f4ece4]"
              >
                <Info size={16} strokeWidth={1.6} />
              </button>
            )}
            {loading ? (
              <div className={`h-8 w-8 rounded-full border ${isChatHome ? 'border-[rgba(255,240,230,0.12)]' : 'border-gray-200'}`} />
            ) : (
              <HeaderAuth />
            )}
          </div>
        </div>
      </header>

      <main className={isChatHome ? '' : 'py-8 sm:py-12'}>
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
                  onRequireAuth={() => setShowLoginPrompt(true)}
                />
              ) : (
                <HomeView
                  onSave={handleSave}
                  onRequireAuth={() => setShowLoginPrompt(true)}
                />
              )
            }
          />
        </Routes>
      </main>

      {!isChatHome && (
        <footer className="mt-auto border-t border-gray-100">
          <div className="mx-auto max-w-3xl px-4 py-6 sm:px-8">
            <p className="text-center text-xs text-gray-400">
              SparkMeme — AI inspiration for content creators
            </p>
          </div>
        </footer>
      )}

      {showLoginPrompt && (
        <LoginPrompt
          onGoLogin={() => {
            setShowLoginPrompt(false);
            navigate('/login');
          }}
          onClose={() => setShowLoginPrompt(false)}
        />
      )}
      {showInfo && <InfoSheet onClose={() => setShowInfo(false)} />}
    </div>
  );
}

export default function App() {
  return <AppShell />;
}
