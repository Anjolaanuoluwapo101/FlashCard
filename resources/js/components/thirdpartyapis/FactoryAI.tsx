import React from 'react';
import GeminiAPI from '@/components/thirdpartyapis/gemini';
// import OpenAIApiComponent from ... (add more as needed)
import { usePage } from '@inertiajs/react';

const components: Record<string, React.ComponentType<any>> = {
    GeminiAPI,
    // OpenAIApi,
    // ClaudeApi,
};

interface FactoryAIProps {
    aiModelName: string;
    // params?: Record<string, any>;
    [key: string]: any;
    images?: File[];
}

export default function FactoryAI({ aiModelName, prompt, params: overrideParams, images }: FactoryAIProps) {
    const { aiModels = [], userAiModelSettings = [] } = usePage<any>().props;
    // Find the model definition
    const selectedModel = aiModels.find((m: any) => m.name === aiModelName);
    if (!selectedModel) return <div>AI model not found: {aiModelName}</div>;
    // Find the component
    const Comp = components[selectedModel.component_name];
    if (!Comp) return <div>AI component not found: {selectedModel.component_name}</div>;
    // Find the user's setting for this model
    const userAISetting = userAiModelSettings.find((s: any) => s.ai_model_id === selectedModel.id);
    // Parse required_params as JSON string
    let requiredParams: string[] = [];
    try {
        requiredParams = JSON.parse(selectedModel.required_params);
    } catch {
        requiredParams = [];
    }
    // Parse user params as JSON string
    let userParams: Record<string, any> = {};
    if (userAISetting) {
        try {
            userParams = userAISetting.params;
        } catch {
            userParams = {};
        }
    }
    // Get params: use override if provided, else from userSetting
    let params: Record<string, any> = {};
    if (overrideParams) {
        params = overrideParams;
    } else {
        params = userParams;
    }
    // Pass images prop if present
    return <Comp {...params} prompt={prompt} images={images} />;
}
