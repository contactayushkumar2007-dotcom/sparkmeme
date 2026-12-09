// API service for SparkMeme generators.
//
// fetchAdviceSlip / fetchDadJoke / fetchProfilePersona call free public APIs
// directly from the browser and fall back to mock data on failure.
//
// generateCustom() calls the server-side /.netlify/functions/generate endpoint
// with the logged-in user's Supabase access token. AI keys never appear here.

import {
  adviceSlips,
  profilePersonas,
  dadJokes,
} from '../data/mock.js';
import { supabase } from '../lib/supabase';

const GENERATE_FUNCTION_URL = '/.netlify/functions/generate';

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function fetchAdviceSlip() {
  try {
    const res = await fetch('https://api.adviceslip.com/advice');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.slip?.advice) return data.slip.advice;
    throw new Error('Unexpected response shape');
  } catch {
    return randomItem(adviceSlips);
  }
}

export async function fetchDadJoke() {
  try {
    const res = await fetch('https://icanhazdadjoke.com/', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.joke) return data.joke;
    throw new Error('Unexpected response shape');
  } catch {
    return randomItem(dadJokes);
  }
}

export async function fetchProfilePersona() {
  try {
    const res = await fetch('https://randomuser.me/api/');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const user = data?.results?.[0];
    if (!user) throw new Error('Unexpected response shape');

    const first = user.name?.first ?? '';
    const last = user.name?.last ?? '';
    const fullName = `${first} ${last}`.trim() || 'Unknown Creator';
    const age = user.dob?.age;
    const city = user.location?.city ?? '';
    const country = user.location?.country ?? '';
    const location = [city, country].filter(Boolean).join(', ');
    const photo = user.picture?.large || user.picture?.medium || null;

    const fallback = randomItem(profilePersonas);

    return {
      name: fullName,
      age: age ?? null,
      location: location || null,
      photo: photo ?? null,
      bio: fallback.bio,
      contentStyle: fallback.contentStyle,
      tone: fallback.tone,
      bestFor: fallback.bestFor,
    };
  } catch {
    const fallback = randomItem(profilePersonas);
    return {
      ...fallback,
      age: null,
      location: null,
      photo: null,
    };
  }
}

// --- Server-side AI generation via Netlify Function ---

export class LimitError extends Error {
  constructor(message, remaining) {
    super(message);
    this.name = 'LimitError';
    this.remaining = remaining;
  }
}

export class GenerationError extends Error {
  constructor(message, debug) {
    super(message);
    this.name = 'GenerationError';
    this.debug = debug;
  }
}

export class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
  }
}

export async function generateCustom(format, prompt) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new AuthError('You need to log in to generate.');
  }

  let res;
  try {
    res = await fetch(GENERATE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ type: 'custom', format, prompt }),
    });
  } catch {
    throw new GenerationError(
      "Couldn't reach the generator. Check your connection and try again."
    );
  }

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    throw new AuthError(data.message || 'Your session expired. Log in again.');
  }

  if (!res.ok) {
    throw new GenerationError(
      data.message || `Request failed (${res.status}).`,
      data.debug
    );
  }

  if (typeof data.text !== 'string' || !data.text) {
    throw new GenerationError('The generator returned an empty result.');
  }

  return {
    text: data.text,
    remaining: typeof data.remaining === 'number' ? data.remaining : null,
  };
}

export async function getRemainingGenerations() {
  return 50;
}
