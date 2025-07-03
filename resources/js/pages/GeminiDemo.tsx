import React, { useState } from 'react';
// import GeminiAPI from '@/components/thirdpartyapis/gemini';
import FactoryAI from '@/components/thirdpartyapis/FactoryAI';

export default function GeminiDemo() {
    const [apiKey, setApiKey] = useState('');
    const [prompt, setPrompt] = useState('What is the capital of France?');
    const [images, setImages] = useState<File[]>([]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setImages(Array.from(e.target.files));
        }
    };

    return (
        <div style={{ maxWidth: 500, margin: '40px auto', padding: 24, border: '1px solid #eee', borderRadius: 8 }}>
            <h2>Gemini API Demo</h2>
            <div style={{ marginBottom: 12 }}>
                <label>Prompt:<br />
                    <textarea
                        value={prompt}
                        onChange={e => setPrompt(e.target.value)}
                        style={{ width: '100%' }}
                        rows={3}
                    />
                </label>
            </div>
            <div style={{ marginBottom: 12 }}>
                <label>Images (multiple allowed):<br />
                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageChange}
                    />
                </label>
            </div>
            <FactoryAI aiModelName='Gemini' prompt={prompt} images={images} />
        </div>
    );
}
