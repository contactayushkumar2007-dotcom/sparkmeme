// API service for SparkMeme's authenticated server-side generator.

import { supabase } from '../lib/supabase';
const GENERATE_FUNCTION_URL = '/.netlify/functions/generate';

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

export async function generateContent(type, intensity, prompt) {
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
      body: JSON.stringify({ type, intensity, prompt: prompt || null }),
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
      data.error || data.message || `Request failed (${res.status}).`,
      data.debug
    );
  }

  if (typeof data.text !== 'string' || !data.text) {
    throw new GenerationError('The generator returned an empty result.');
  }

  return { text: data.text };
}
