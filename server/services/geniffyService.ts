import { Geniffy } from 'geniffy';
import { isConfiguredValue } from '../env';

let cachedClient: Geniffy | null = null;

export function isGeniffyConfigured(): boolean {
  return isConfiguredValue(process.env.GENIFFY_API_KEY);
}

function getGeniffyClient(): Geniffy | null {
  if (!isGeniffyConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new Geniffy({
      apiKey: process.env.GENIFFY_API_KEY!.trim(),
    });
  }
  return cachedClient;
}

/**
 * Fetches an isolated Geniffy memory briefing for an authenticated user or department space.
 * Fails open (returns null) if Geniffy is unconfigured or times out so core AI routes never block.
 */
export async function fetchGeniffyBriefing(
  spaceId: string,
  cue: string
): Promise<string | null> {
  const client = getGeniffyClient();
  if (!client || !spaceId.trim()) return null;

  try {
    const space = client.space(spaceId.trim().slice(0, 120));
    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 2500)
    );
    const result = await Promise.race([
      space.briefing({ cue: cue.slice(0, 400) }),
      timeoutPromise,
    ]);
    if (typeof result === 'string' && result.trim()) {
      return result.trim().slice(0, 1500);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Records non-PII civic operational interaction context into an isolated Geniffy space.
 */
export async function recordGeniffyInteraction(
  spaceId: string,
  noteText: string
): Promise<void> {
  const client = getGeniffyClient();
  if (!client || !spaceId.trim() || !noteText.trim()) return;

  try {
    const space = client.space(spaceId.trim().slice(0, 120));
    await space.memories.add({
      text: noteText.trim().slice(0, 1500),
    });
  } catch {
    // Non-fatal background memory persistence
  }
}
