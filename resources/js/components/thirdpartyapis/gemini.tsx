// import React, { useState, ReactNode } from 'react';
// import {
//     GoogleGenAI, // Main SDK class for Gemini API
//     createUserContent, // Helper to build multi-modal prompt content
//     createPartFromUri, // Helper to reference uploaded files in prompt
// } from '@google/genai';

// // Props for the GeminiAPI component
// interface GeminiAPIProps {
//     apiKey: string; // Gemini API key
//     prompt: string; // User's text prompt
//     images?: File[]; // Optional: array of images (File objects from input)
//     onResult?: (result: string) => void; // Optional: callback for result
//     children?: (args: {
//         result: string;
//         loading: boolean;
//         error: string | null;
//         sendPrompt: (customPrompt?: string, images?: File[]) => void;
//     }) => ReactNode;
// }

// // Helper: Convert a File to a base64 string (for inline image data)
// function fileToBase64(file: File): Promise<string> {
//     return new Promise((resolve, reject) => {
//         const reader = new FileReader();
//         reader.onload = () => resolve((reader.result as string).split(',')[1]); // Remove data:...;base64,
//         reader.onerror = reject;
//         reader.readAsDataURL(file);
//     });
// }

// /**
//  * GeminiAPI React component
//  * Supports text and multi-modal (image+text) prompts using the Gemini API.
//  * - Uploads the first image (if any) to the Gemini API and references it in the prompt.
//  * - Inlines any additional images as base64 data in the prompt.
//  * - Uses the official SDK for all API calls.
//  */
// export default function GeminiAPI({ apiKey, prompt, images = [], onResult, children }: GeminiAPIProps) {
//     const [result, setResult] = useState(''); // Stores the AI's response
//     const [loading, setLoading] = useState(false); // Loading state
//     const [error, setError] = useState<string | null>(null); // Error state

//     /**
//      * Sends a prompt (and optional images) to the Gemini API.
//      * @param customPrompt Optional override for the prompt
//      * @param customImages Optional override for the images array
//      */
//     const sendPrompt = async (
//         customPrompt?: string,
//         customImages?: File[]
//     ) => {
//         setLoading(true);
//         setError(null);
//         setResult('');
//         try {
//             // Initialize Gemini API client
//             const ai = new GoogleGenAI({ apiKey });
//             // Use custom images if provided, else use prop
//             const imgs = customImages !== undefined ? customImages : images;
//             // Default: just send the prompt as text
//             let contents: any = customPrompt || prompt;
//             // If images are provided, build a multi-modal prompt
//             if (imgs && imgs.length > 0) {
//                 // 'parts' will hold the prompt and all image parts
//                 const parts: any[] = [customPrompt || prompt];
//                 for (let i = 0; i < imgs.length; i++) {
//                     const file = imgs[i];
//                     if (file && file.type.startsWith('image/')) {
//                         if (i === 0) {
//                             // Upload the first image to Gemini API (returns a URI)
//                             const uploadedFile = await ai.files.upload({
//                                 file,
//                                 config: { mimeType: file.type },
//                             });
//                             // Reference the uploaded image in the prompt
//                             parts.push(createPartFromUri(uploadedFile.uri, uploadedFile.mimeType));
//                         } else {
//                             // Inline all other images as base64 data
//                             const base64 = await fileToBase64(file);
//                             parts.push({
//                                 inlineData: {
//                                     mimeType: file.type,
//                                     data: base64,
//                                 },
//                             });
//                         }
//                     }
//                 }
//                 // Build the multi-modal prompt using all parts
//                 contents = createUserContent(parts);
//             }
//             // Call Gemini API with the constructed prompt
//             const response = await ai.models.generateContent({
//                 model: 'gemini-2.5-flash', // Use the latest Gemini model
//                 contents,
//                 config: {
//                     thinkingConfig: {
//                         thinkingBudget: 0, // Disable 'thinking' for speed/cost
//                     },
//                 },
//             });
//             // Get the AI's response text
//             const text = response.text;
//             setResult(text);
//             if (onResult) onResult(text);
//         } catch (e: any) {
//             // Handle errors (network, API, etc)
//             setError(e.message || 'Unknown error');
//         } finally {
//             setLoading(false);
//         }
//     };

//     // If using the render prop pattern, provide all state and sendPrompt
//     if (typeof children === 'function') {
//         return children({ result, loading, error, sendPrompt });
//     }

//     // Default UI: button to send, and show result/error
//     return (
//         <div>
//             <button onClick={() => sendPrompt()} disabled={loading || !apiKey || !prompt}>
//                 {loading ? 'Loading...' : 'Ask Gemini'}
//             </button>
//             {error && <div style={{ color: 'red' }}>{error}</div>}
//             {result && <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{result}</div>}
//         </div>
//     );
// }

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
    const [cacheId, setCacheId] = useState<string | null>(null); // Context cache ID
    const [cacheActive, setCacheActive] = useState(false); // Is context caching active?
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
                            parts.push(createPartFromUri(uploadedFile.uri, uploadedFile.mimeType));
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
            // If context caching is active, add cachedContent to config
            const config: any = {
                thinkingConfig: { thinkingBudget: 0 },
            };
            if (cacheActive && cacheId) {
                config.cachedContent = cacheId;
            }
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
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

    // Handler to activate context caching (text only for demo, can add file input)
    const handleActivateCache = async () => {
        setCacheLoading(true);
        setCacheMsg('Creating context cache...');
        try {
            console.log("prompt: " + prompt)
            // For demo: cache the current prompt as context
            const id = await createGeminiContextCache({ apiKey, text: prompt });
            setCacheId(id);
            setCacheActive(true);
            setCacheMsg('Context cache activated!');
        } catch (e: any) {
            setCacheMsg('Failed to create cache: ' + (e.message || 'Unknown error'));
        } finally {
            setCacheLoading(false);
        }
    };
    // Handler to clear/reset context cache
    const handleClearCache = () => {
        setCacheId(null);
        setCacheActive(false);
        setCacheMsg('Context cache cleared.');
    };

    // If using the render prop pattern, provide all state and sendPrompt
    if (typeof children === 'function') {
        return children({ result, loading, error, sendPrompt });
    }

    // Default UI: button to send, and show result/error
    return (
        <div>
            <div style={{ marginBottom: 12 }}>
                <button onClick={handleActivateCache} disabled={cacheLoading || cacheActive || !apiKey || !prompt}>
                    {cacheLoading ? 'Activating...' : cacheActive ? 'Context Active' : 'Activate Context Cache'}
                </button>
                <button onClick={handleClearCache} disabled={!cacheActive} style={{ marginLeft: 8 }}>
                    Reset Context Cache
                </button>
                {cacheMsg && <div style={{ color: cacheActive ? 'green' : 'red', marginTop: 4 }}>{cacheMsg}</div>}
            </div>
            <button onClick={() => sendPrompt()} disabled={loading || !apiKey || !prompt}>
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
        parts.push(createPartFromUri(uploadedDoc.uri, uploadedDoc.mimeType));
    }
    if (parts.length === 0) throw new Error('Must provide file or text for context cache');
    // Create a cache with the provided parts and system instruction
    const cache = await ai.caches.create({
        model: modelName,
        config: {
            contents: createUserContent(parts),
            systemInstruction,
        },
    });
    return cache.name; // cacheId to use in generateContent
}
