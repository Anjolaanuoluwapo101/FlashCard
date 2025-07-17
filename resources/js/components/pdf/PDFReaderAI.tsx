import React, { useState } from 'react';
import FactoryAI from '@/components/thirdpartyapis/FactoryAI';

interface PDFReaderAIProps {
    selectedText: string;
    aiModelName: string;
    onClose: () => void;
}

export default function PDFReaderAI({ selectedText, aiModelName, onClose }: PDFReaderAIProps) {
    const [result, setResult] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    return (
        <div className="pdfreader2-ai-results bg-white p-4 rounded-lg shadow-md border border-gray-200 mt-4">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium">AI Analysis Result</h3>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>

            <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Selected Text:</label>
                <div className="p-2 bg-gray-50 rounded-md border border-gray-200 text-sm">
                    {selectedText}
                </div>
            </div>

            <FactoryAI
                aiModelName={aiModelName}
                prompt={selectedText}
                onResult={(result: string) => setResult(result)}
            />

            {loading && <div className="text-center py-4">Loading...</div>}
            {error && <div className="text-red-500 text-sm mb-4">{error}</div>}

            {result && (
                <div className="mt-4 p-3 bg-gray-50 rounded-md border border-gray-200 whitespace-pre-wrap">
                    <label className="block text-sm font-medium text-gray-700 mb-1">AI Response:</label>
                    {result}
                </div>
            )}
        </div>
    );
}
