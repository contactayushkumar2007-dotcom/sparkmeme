import { useState, useCallback } from 'react';
import { ArrowLeft, Copy, Save, RefreshCw, Check, Loader2, AlertCircle } from 'lucide-react';
import type { GeneratorType, Intensity, SavedItem } from '../types';
import {
  AuthError,
  GenerationError,
  generateContent,
} from '../services/api.js';

const TITLES: Record<GeneratorType, string> = {
  'dark-jokes': 'Dark Jokes',
  'roast-me': 'Roast Me',
  'twisted-advice': 'Twisted Advice',
  'anti-dad-jokes': 'Anti-Dad Jokes',
};

const SUBTITLES: Record<GeneratorType, string> = {
  'dark-jokes': 'Short, sharp one-liners from the bleak side of life.',
  'roast-me': 'Give us a topic or name. We will try not to make it personal.',
  'twisted-advice': 'Advice slips with a cynical little turn at the end.',
  'anti-dad-jokes': 'Groan-worthy jokes that took a wrong turn somewhere.',
};

const INTENSITIES: { value: Intensity; label: string }[] = [
  { value: 'dark', label: 'dark' },
  { value: 'darker', label: 'darker' },
  { value: 'pitch-black', label: 'pitch black' },
];

const MAX_PROMPT_LENGTH = 200;

interface GeneratorViewProps {
  type: GeneratorType;
  onBack: () => void;
  onSave: (item: SavedItem) => void;
}

export default function GeneratorView({ type, onBack, onSave }: GeneratorViewProps) {
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [intensity, setIntensity] = useState<Intensity>('dark');

  const requiresPrompt = type === 'roast-me';

  const generate = useCallback(async () => {
    if (requiresPrompt && !prompt.trim()) return;

    setLoading(true);
    setError(false);
    setAuthError(false);
    setErrorMessage('');
    setCopied(false);
    setSaved(false);
    setResult(null);

    try {
      const generated = await generateContent(type, intensity, prompt.trim() || null);
      setResult(generated.text);
    } catch (err) {
      if (err instanceof AuthError) {
        setError(true);
        setAuthError(true);
        setErrorMessage(err.message);
      } else {
        setError(true);
        setErrorMessage(
          err instanceof GenerationError
            ? err.message
            : "Couldn't generate content right now. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [type, intensity, prompt, requiresPrompt]);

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
      type,
      text: result,
      createdAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [result, type, onSave]);

  const handleRegenerate = useCallback(() => {
    generate();
  }, [generate]);

  const generateDisabled = loading || (requiresPrompt && !prompt.trim());

  return (
    <div className="px-4 sm:px-8">
      <div className="max-w-2xl mx-auto pt-8 sm:pt-12">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-black transition-colors duration-150 mb-8"
        >
          <ArrowLeft size={14} strokeWidth={1.5} />
          Back
        </button>

        <div className="mb-10">
          <h2 className="text-xl font-medium text-black">{TITLES[type]}</h2>
          <p className="text-xs text-gray-500 mt-1">{SUBTITLES[type]}</p>
        </div>

        {requiresPrompt && (
          <div className="mb-8">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value.slice(0, MAX_PROMPT_LENGTH))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !generateDisabled) generate();
              }}
              placeholder="e.g. my group project"
              maxLength={MAX_PROMPT_LENGTH}
              className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded text-black placeholder:text-gray-300 focus:outline-none focus:border-black transition-colors duration-150"
            />
            <div className="flex justify-end mt-2">
              <span className="text-xs text-gray-300">
                {prompt.length}/{MAX_PROMPT_LENGTH}
              </span>
            </div>
          </div>
        )}

        <div className="mb-8">
          <p className="text-xs text-gray-400 mb-2">Intensity</p>
          <div className="flex gap-2">
            {INTENSITIES.map((option) => (
              <button
                key={option.value}
                onClick={() => setIntensity(option.value)}
                className={`px-3 py-1.5 text-xs rounded-full border transition-colors duration-150 ${
                  intensity === option.value
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 text-gray-500 hover:border-black hover:text-black'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-10">
          <button
            onClick={generate}
            disabled={generateDisabled}
            className="px-5 py-2 text-sm font-medium border border-black rounded text-black bg-white hover:bg-black hover:text-white transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 size={14} strokeWidth={1.5} className="animate-spin" />
                Generating…
              </span>
            ) : (
              'Generate'
            )}
          </button>
        </div>

        <div className="min-h-[200px]">
          {loading && (
            <div className="border border-gray-200 rounded p-8 flex items-center justify-center gap-2">
              <Loader2
                size={16}
                strokeWidth={1.5}
                className="animate-spin text-gray-400"
              />
              <span className="text-sm text-gray-400">Generating…</span>
            </div>
          )}

          {!loading && error && (
            <div className="border border-gray-200 rounded p-8 text-center animate-fade-in">
              <div className="flex items-center justify-center gap-2 mb-3">
                <AlertCircle size={16} strokeWidth={1.5} className="text-gray-400" />
                <p className="text-sm text-gray-500">
                  {authError
                    ? 'You need to log in to generate. Log in and try again.'
                    : errorMessage || "Couldn't generate content right now. Please try again."}
                </p>
              </div>
              <button
                onClick={handleRegenerate}
                className="text-xs text-black underline underline-offset-2 hover:opacity-70 transition-opacity"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && !result && (
            <div className="border border-dashed border-gray-200 rounded p-10 text-center">
              <p className="text-sm text-gray-400">
                {requiresPrompt
                  ? 'Enter a topic and press Generate.'
                  : 'Press Generate to get a result.'}
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="border border-gray-200 rounded p-8 animate-fade-in">
              <p className="text-base text-black leading-relaxed whitespace-pre-line">
                {result}
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="flex items-center gap-5 mt-5">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-black transition-colors duration-150"
              >
                {copied ? (
                  <Check size={13} strokeWidth={1.5} />
                ) : (
                  <Copy size={13} strokeWidth={1.5} />
                )}
                {copied ? 'Copied' : 'Copy'}
              </button>

              <button
                onClick={handleSave}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-black transition-colors duration-150"
              >
                {saved ? (
                  <Check size={13} strokeWidth={1.5} />
                ) : (
                  <Save size={13} strokeWidth={1.5} />
                )}
                {saved ? 'Saved' : 'Save'}
              </button>

              <button
                onClick={handleRegenerate}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-black transition-colors duration-150"
              >
                <RefreshCw size={13} strokeWidth={1.5} />
                Regenerate
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
