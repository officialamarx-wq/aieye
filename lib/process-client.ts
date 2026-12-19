'use client';

// Runs transcription, then scoring, as two short requests.
export async function processCall(callId: string, fresh = false): Promise<string | null> {
  for (const step of ['transcribe', 'score']) {
    const res = await fetch(`/api/calls/${callId}/process?step=${step}${fresh && step === 'transcribe' ? '&fresh=1' : ''}`, { method: 'POST' });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return body.error || res.statusText || 'Failed';
    }
  }
  return null;
}
