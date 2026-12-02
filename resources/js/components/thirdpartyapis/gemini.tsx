import React, { useState, ReactNode } from 'react';
import { csrfHeaders } from '@/lib/csrf';

// The API key lives on the server; this component only talks to the app's own proxy endpoints.
interface GeminiAPIProps {
    prompt: string; // User's text prompt
    images?: File[]; // Optional: array of images (File objects from input)
    onResult?: (result: string) => void; // Optional: callback for result
    children?: (args: {
        result: string;
        loading: boolean;
        error: string | null;
        sendPrompt: (customPrompt?: string, images?: File[]) => void;
    }) => ReactNode;
}

async function postProxy<T>(url: string, body: FormData): Promise<T> {
    const resp = await fetch(url, {
        method: 'POST',
        headers: { Accept: 'application/json', ...csrfHeaders() },
        body,
    });
    const json = await resp.json().catch(() => null);
    if (!resp.ok) {
        throw new Error(json?.message ?? 'Request failed');
    }
    return json as T;
}

/**
 * GeminiAPI React component
 * Supports text and multi-modal (image+text) prompts, plus context caches, through the server-side proxy.
 */
export default function GeminiAPI({ prompt, images = [], onResult, children }: GeminiAPIProps) {
    const [result, setResult] = useState(''); // Stores the AI's response
    const [loading, setLoading] = useState(false); // Loading state
    const [error, setError] = useState<string | null>(null); // Error state
    // Multiple caches support
    const [cacheList, setCacheList] = useState<{ id: string; label: string }[]>([]); // All created caches
    const [activeCacheId, setActiveCacheId] = useState<string | null>(null); // Selected cache
    const [cacheLoading, setCacheLoading] = useState(false); // Loading state for cache
    const [cacheMsg, setCacheMsg] = useState<string>(''); // Cache status message

    const sendPrompt = async (customPrompt?: string, customImages?: File[]) => {
        setLoading(true);
        setError(null);
        setResult('');
        try {
            const form = new FormData();
            form.append('prompt', customPrompt || prompt);
            (customImages !== undefined ? customImages : images)
                .filter((f) => f.type.startsWith('image/'))
                .forEach((f) => form.append('images[]', f));
            if (activeCacheId) form.append('cache_id', activeCacheId);

            const { text } = await postProxy<{ text: string }>('/ai/gemini/generate', form);
            setResult(text);
            if (onResult) onResult(text);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Unknown error');
        } finally {
            setLoading(false);
        }
    };

    // Handler to add a new cache (text and/or the first image)
    const handleActivateCache = async () => {
        setCacheLoading(true);
        setCacheMsg('Creating context cache...');
        try {
            const form = new FormData();
            form.append('prompt', prompt);
            if (images.length > 0) form.append('image', images[0]);
            const { cache_id } = await postProxy<{ cache_id: string }>('/ai/gemini/cache', form);
            setCacheList((prev) => [...prev, { id: cache_id, label: prompt.slice(0, 30) + (prompt.length > 30 ? '...' : '') }]);
            setCacheMsg('Context cache added!');
        } catch (e) {
            setCacheMsg('Failed to create cache: ' + (e instanceof Error ? e.message : 'Unknown error'));
        } finally {
            setCacheLoading(false);
        }
    };

    // Handler to clear all caches
    const handleClearCache = () => {
        setCacheList([]);
        setActiveCacheId(null);
        setCacheMsg('All context caches cleared.');
    };
    // Handler to remove a single cache
    const handleRemoveCache = (id: string) => {
        setCacheList(list => list.filter(c => c.id !== id));
        if (activeCacheId === id) setActiveCacheId(null);
    };

    // If using the render prop pattern, provide all state and sendPrompt
    if (typeof children === 'function') {
        return children({ result, loading, error, sendPrompt });
    }

    // Default UI: button to send, and show result/error
    return (
        <div>
            <div style={{ marginBottom: 12 }}>
                <button onClick={handleActivateCache} disabled={cacheLoading || !prompt}>
                    {cacheLoading ? 'Adding...' : 'Add Context Cache'}
                </button>
                <button onClick={handleClearCache} disabled={cacheList.length === 0} style={{ marginLeft: 8 }}>
                    Clear All Caches
                </button>
                {cacheMsg && <div style={{ color: 'green', marginTop: 4 }}>{cacheMsg}</div>}
            </div>
            {/* List and select caches */}
            {cacheList.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                    <b>Context Caches:</b>
                    <ul style={{ paddingLeft: 16 }}>
                        {cacheList.map(cache => (
                            <li key={cache.id} style={{ marginBottom: 4 }}>
                                <label>
                                    <input
                                        type="radio"
                                        checked={activeCacheId === cache.id}
                                        onChange={() => setActiveCacheId(cache.id)}
                                        style={{ marginRight: 4 }}
                                    />
                                    {cache.label}
                                </label>
                                <button onClick={() => handleRemoveCache(cache.id)} style={{ marginLeft: 8 }}>
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <button onClick={() => sendPrompt()} disabled={loading || !prompt}>
                {loading ? 'Loading...' : 'Ask Gemini'}
            </button>
            {error && <div style={{ color: 'red' }}>{error}</div>}
            {result && <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{result}</div>}
        </div>
    );
}
