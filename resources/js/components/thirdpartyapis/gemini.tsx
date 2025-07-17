import React, { useState, ReactNode } from 'react';
import {
    GoogleGenAI, // Main SDK class for Gemini API
    createUserContent, // Helper to build multi-modal prompt content
    createPartFromUri, // Helper to reference uploaded files in prompt
} from '@google/genai';

// Props for the GeminiAPI component
interface GeminiAPIProps {
    apiKey: string; // Gemini API key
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

// Helper: Convert a File to a base64 string (for inline image data)
function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]); // Remove data:...;base64,
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/**
 * GeminiAPI React component
 * Supports text and multi-modal (image+text) prompts using the Gemini API.
 * - Uploads the first image (if any) to the Gemini API and references it in the prompt.
 * - Inlines any additional images as base64 data in the prompt.
 * - Uses the official SDK for all API calls.
 */
export default function GeminiAPI({ apiKey, prompt, images = [], onResult, children }: GeminiAPIProps) {
    const [result, setResult] = useState(''); // Stores the AI's response
    const [loading, setLoading] = useState(false); // Loading state
    const [error, setError] = useState<string | null>(null); // Error state
    // Multiple caches support
    const [cacheList, setCacheList] = useState<{ id: string; label: string }[]>([]); // All created caches
    const [activeCacheId, setActiveCacheId] = useState<string | null>(null); // Selected cache
    const [cacheLoading, setCacheLoading] = useState(false); // Loading state for cache
    const [cacheMsg, setCacheMsg] = useState<string>(''); // Cache status message

    /**
     * Sends a prompt (and optional images) to the Gemini API.
     * @param customPrompt Optional override for the prompt
     * @param customImages Optional override for the images array
     */
    const sendPrompt = async (
        customPrompt?: string,
        customImages?: File[]
    ) => {
        setLoading(true);
        setError(null);
        setResult('');
        try {
            const ai = new GoogleGenAI({ apiKey });
            const imgs = customImages !== undefined ? customImages : images;
            let contents: any = customPrompt || prompt;
            if (imgs && imgs.length > 0) {
                const parts: any[] = [customPrompt || prompt];
                for (let i = 0; i < imgs.length; i++) {
                    const file = imgs[i];
                    if (file && file.type.startsWith('image/')) {
                        if (i === 0) {
                            const uploadedFile = await ai.files.upload({
                                file,
                                config: { mimeType: file.type },
                            });
                            if (typeof uploadedFile.uri === 'string' && typeof uploadedFile.mimeType === 'string') {
                                parts.push(createPartFromUri(uploadedFile.uri, uploadedFile.mimeType));
                            }
                        } else {
                            const base64 = await fileToBase64(file);
                            parts.push({
                                inlineData: {
                                    mimeType: file.type,
                                    data: base64,
                                },
                            });
                        }
                    }
                }
                contents = createUserContent(parts);
            }
            // If a cache is selected, add it to config
            const config: any = {
                // thinkingConfig: { thinkingBudget: 0 },
            };
            if (activeCacheId) {
                config.cachedContent = activeCacheId;
            }
            const response = await ai.models.generateContent({
                model: 'models/gemini-1.5-flash-002',
                contents,
                config,
            });
            const text: string = response.text ? response.text : '';
            setResult(text);
            if (onResult) onResult(text);
        } catch (e: any) {
            setError(e.message || 'Unknown error');
        } finally {
            setLoading(false);
        }
    };

    // Handler to add a new cache (text and/or file)
    const handleActivateCache = async () => {
        setCacheLoading(true);
        setCacheMsg('Creating context cache...');
        try {
            let fileToCache: File | undefined = undefined;
            if (images && images.length > 0) {
                fileToCache = images[0];
            }
            const id = await createGeminiContextCache({ apiKey, text: prompt, file: fileToCache });
            // Add new cache to list, label with first 30 chars of prompt
            setCacheList(prev => [...prev, { id, label: prompt.slice(0, 30) + (prompt.length > 30 ? '...' : '') }]);
            setCacheMsg('Context cache added!');
        } catch (e: any) {
            setCacheMsg('Failed to create cache: ' + (e.message || 'Unknown error'));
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
                <button onClick={handleActivateCache} disabled={cacheLoading || !apiKey || !prompt}>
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
            <button onClick={() => sendPrompt()} disabled={!apiKey || !prompt}>
                {loading ? 'Loading...' : 'Ask Gemini'}
            </button>
            {error && <div style={{ color: 'red' }}>{error}</div>}
            {result && <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{result}</div>}
        </div>
    );
}

/**
 * Helper function to create a context cache on Gemini API.
 * Can cache a file, text, or both. Returns the cache name (cacheId).
 * Usage: Call this function with a File, text, or both, and a system instruction to get a cacheId for future requests.
 */
export async function createGeminiContextCache({
    apiKey,
    file,
    text,
    systemInstruction = 'You are an expert analyzing transcripts.',
    modelName = 'models/gemini-1.5-flash-002',
}: {
    apiKey: string;
    file?: File;
    text?: string;
    systemInstruction?: string;
    modelName?: string;
}): Promise<string> {
    const ai = new GoogleGenAI({ apiKey });
    const parts: any[] = [];
    // Add text part if provided
    if (text) parts.push(text);
    // Add file part if provided
    if (file) {
        const uploadedDoc = await ai.files.upload({
            file,
            config: { mimeType: file.type },
        });
        if (typeof uploadedDoc.uri === 'string' && typeof uploadedDoc.mimeType === 'string') {
            parts.push(createPartFromUri(uploadedDoc.uri, uploadedDoc.mimeType));
        }
    }
    if (parts.length === 0) throw new Error('Must provide file or text for context cache');
    // Create a cache with the provided parts and system instruction
    const ttl = `${2000 * 3600}s`; // Roughly 2 Months in seconds
    const cache = await ai.caches.create({
        model: modelName,
        config: {
            contents: createUserContent(parts),
            systemInstruction,
            ttl
        },
    });
    if (!cache.name) {
        throw new Error('Failed to get cache name from API response');
    }

    return cache.name; // cacheId to use in generateContent
}
