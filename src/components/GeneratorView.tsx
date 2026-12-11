import { useState, useCallback } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  RefreshCw,
  Save,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import type { GeneratorType, Intensity, SavedItem } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { AuthError, GenerationError, generateContent } from '../services/api.js';

const PLACEHOLDERS: Record<GeneratorType, string> = {
  'dark-jokes': 'a topic... mondays, my ex, student loans',
  'roast-me': 'who or what are we roasting?',
  'twisted-advice': 'a problem... rent, deadlines, adulthood',
  'anti-dad-jokes': 'a topic... meetings, taxes, modern life',
};

const MODES: { value: GeneratorType; label: string }[] = [
  { value: 'dark-jokes', label: 'dark jokes' },
  { value: 'roast-me', label: 'roast me' },
  { value: 'twisted-advice', label: 'twisted advice' },
  { value: 'anti-dad-jokes', label: 'anti-dad jokes' },
];

const INTENSITIES: { value: Intensity; label: string; description: string }[] = [
  { value: 'dark', label: 'dark', description: 'lightly morbid and playful' },
  { value: 'darker', label: 'darker', description: 'bleak, cynical, and sharper' },
  { value: 'pitch-black', label: 'pitch black', description: 'existential wit at full power' },
];

const LOADING_MESSAGES = [
  'consulting the void',
  'making it worse',
  'finding the bright side',
  'deleting the bright side',
];

const MAX_PROMPT_LENGTH = 200;

interface GeneratorViewProps {
  type: GeneratorType;
  onBack: () => void;
  onSave: (item: SavedItem) => void;
  onRequireAuth?: () => void;
  showBack?: boolean;
}

export default function GeneratorView({
  type,
  onBack,
  onSave,
  onRequireAuth,
  showBack = true,
}: GeneratorViewProps) {
  const { user } = useAuth();
  const [activeType, setActiveType] = useState<GeneratorType>(type);
  const [intensity, setIntensity] = useState<Intensity>('dark');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [resultPrompt, setResultPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState(LOADING_MESSAGES[0]);
  const [error, setError] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showIntensity, setShowIntensity] = useState(false);

  const requiresPrompt = activeType === 'roast-me';

  const selectMode = useCallback((nextType: GeneratorType) => {
    setActiveType(nextType);
    setResult(null);
    setPrompt('');
    setError(false);
    setAuthError(false);
    setErrorMessage('');
  }, []);

  const generate = useCallback(async () => {
    if (!user) {
      onRequireAuth?.();
      return;
    }
    if (requiresPrompt && !prompt.trim()) return;

    setLoading(true);
    setLoadingMessage(
      LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)]
    );
    setError(false);
    setAuthError(false);
    setErrorMessage('');
    setCopied(false);
    setSaved(false);
    setResult(null);

    try {
      const generated = await generateContent(
        activeType,
        intensity,
        prompt.trim() || null
      );
      setResult(generated.text);
      setResultPrompt(prompt.trim() || 'random prompt');
    } catch (err) {
      setError(true);
      if (err instanceof AuthError) {
        setAuthError(true);
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          err instanceof GenerationError
            ? err.message
            : "Couldn't generate content right now. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [activeType, intensity, onRequireAuth, prompt, requiresPrompt, user]);

  const handleCopy = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard may be unavailable; silently ignore
    }
  }, [result]);

  const handleSave = useCallback(() => {
    if (!result) return;
    onSave({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: activeType,
      text: result,
      createdAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [activeType, onSave, result]);

  const generateDisabled = loading || (requiresPrompt && !prompt.trim());

  return (
    <div className="chat-screen">
      <div className="chat-content">
        {showBack && (
          <button
            onClick={onBack}
            className="chat-back"
            aria-label="Back"
          >
            <ArrowLeft size={15} strokeWidth={1.5} />
            Back
          </button>
        )}

        <section className="chat-hero">
          <p className="chat-eyebrow">sparkmeme</p>
          <h1>dark humor, on demand.</h1>
          <p>for the moments when a normal response would be too healthy.</p>
        </section>

        {result && (
          <section className="chat-result animate-fade-in">
            <p className="chat-user-prompt">{resultPrompt}</p>
            <div className="chat-result-card">
              <p>{result}</p>
            </div>
            <div className="chat-actions">
              <button onClick={handleCopy}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'copied' : 'copy'}
              </button>
              <button onClick={handleSave}>
                {saved ? <Check size={14} /> : <Save size={14} />}
                {saved ? 'saved' : 'save'}
              </button>
              <button onClick={generate} disabled={loading}>
                <RefreshCw size={14} />
                regenerate
              </button>
              <button type="button" className="chat-share-placeholder">
                <Share2 size={14} />
                share
              </button>
            </div>
          </section>
        )}

        {loading && (
          <div className="chat-loading animate-fade-in">
            <Sparkles size={16} className="chat-loading-spark" />
            <span>{loadingMessage}</span>
          </div>
        )}

        {!loading && error && (
          <div className="chat-error animate-fade-in">
            <div>
              <p>
                {authError
                  ? 'log in to generate. the void requires an account.'
                  : "couldn't generate anything useful."}
              </p>
              {errorMessage && (
                <p className="chat-error-reason">Request failed: {errorMessage}</p>
              )}
            </div>
            <button onClick={generate}>try again</button>
          </div>
        )}
      </div>

      <div className="chat-controls">
        <div className="chat-mode-row" role="tablist" aria-label="Generator modes">
          {MODES.map((mode) => (
            <button
              key={mode.value}
              role="tab"
              aria-selected={activeType === mode.value}
              onClick={() => selectMode(mode.value)}
              className={activeType === mode.value ? 'selected' : ''}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="chat-prompt-bar">
          <button
            className="chat-intensity-pill"
            onClick={() => setShowIntensity(true)}
            aria-label={`Intensity: ${intensity}`}
          >
            {intensity}
          </button>
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value.slice(0, MAX_PROMPT_LENGTH))}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !generateDisabled) generate();
            }}
            placeholder={PLACEHOLDERS[activeType]}
            maxLength={MAX_PROMPT_LENGTH}
            aria-label={PLACEHOLDERS[activeType]}
          />
          <button
            className="chat-send"
            onClick={generate}
            disabled={generateDisabled}
            aria-label="Send prompt"
          >
            <Send size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {showIntensity && (
        <div className="sheet-backdrop" onClick={() => setShowIntensity(false)}>
          <section
            className="bottom-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="intensity-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-heading">
              <div>
                <p className="sheet-kicker">choose your damage</p>
                <h2 id="intensity-title">intensity</h2>
              </div>
              <button onClick={() => setShowIntensity(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="sheet-options">
              {INTENSITIES.map((option) => (
                <button
                  key={option.value}
                  onClick={() => {
                    setIntensity(option.value);
                    setShowIntensity(false);
                  }}
                  className={intensity === option.value ? 'selected' : ''}
                >
                  <span>{option.label}</span>
                  <small>{option.description}</small>
                  {intensity === option.value && <Check size={15} />}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
