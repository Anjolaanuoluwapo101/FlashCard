import { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';

export default function Profile() {
    const { auth, aiModels = [], userAiModelSettings = [] } = usePage<any>().props;
    const [selectedModelId, setSelectedModelId] = useState<number>(aiModels[0]?.id || 1);
    const selectedModel = aiModels.find((m: any) => m.id === selectedModelId) || {};
    let requiredParams: string[] = [];
    try {
        requiredParams = JSON.parse(selectedModel.required_params || '[]');
    } catch {
        requiredParams = [];
    }
    const userSetting = userAiModelSettings.find((s: any) => s.ai_model_id === selectedModelId);
    const [params, setParams] = useState<Record<string, string>>(() => {
        if (userSetting && typeof userSetting.params === 'string') {
            try {
                return JSON.parse(userSetting.params);
            } catch {
                return {};
            }
        }
        const blank: Record<string, string> = {};
        requiredParams.forEach((p: string) => { blank[p] = ''; });
        return blank;
    });
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');

    const { data, setData, patch, errors, processing } = useForm({
        name: auth.user.name,
        email: auth.user.email,
    });

    // When model changes, just reset params to blank or user's saved
    const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = Number(e.target.value);
        console.log('id:' + id)

        setSelectedModelId(id);
        const model = aiModels.find((m: any) => m.id === id) || {};
        console.log('model' + JSON.stringify(model))
        let reqParams: string[] = [];
        try {
            reqParams = JSON.parse(model.required_params || '[]');
        } catch {
            reqParams = [];
        }
        const setting = userAiModelSettings.find((s: any) => s.ai_model_id === id);
        console.log('Setting' + setting)
        if (setting && typeof setting.params === 'string') {
            try {
                setParams(JSON.parse(setting.params));
                return;
            } catch { }
        }
        const blank: Record<string, string> = {};
        reqParams.forEach((p: string) => { blank[p] = ''; });
        setParams(blank);
    };

    const handleSaveAI = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        const resp = await fetch('/settings/ai-model', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '' },
            body: JSON.stringify({ ai_model_id: selectedModelId, params: JSON.stringify(params) }),
        });

        if (resp.ok) {
            setSaveMsg('AI model settings saved!');
        } else {
            setSaveMsg('Failed to save AI model settings.');
        }
        setSaving(false);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Profile settings', href: '/settings/profile' }]}>
            <Head title="Profile settings" />
            <SettingsLayout>
                <form onSubmit={e => { e.preventDefault(); patch(route('profile.update')); }} className="space-y-4 max-w-md mx-auto mt-8">
                    <Label>Name</Label>
                    <Input value={data.name} onChange={e => setData('name', e.target.value)} required />
                    <Label>Email</Label>
                    <Input value={data.email} onChange={e => setData('email', e.target.value)} required type="email" />
                    <Button disabled={processing}>Save Profile</Button>
                </form>
                <div className="mt-10 p-4 border rounded max-w-md mx-auto">
                    <h3 className="font-semibold mb-2">AI Model Settings</h3>
                    <form onSubmit={handleSaveAI} className="space-y-3">
                        <Label>Select AI Model</Label>
                        <select value={selectedModelId} onChange={handleModelChange} className="block w-full border rounded p-2">
                            {aiModels.map((m: any) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                        </select>
                        {requiredParams.map((param: string) => (
                            <div key={param}>
                                <Label>{param.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</Label>
                                <Input value={params[param] || ''} onChange={e => setParams(prev => ({ ...prev, [param]: e.target.value }))} required />
                            </div>
                        ))}
                        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save AI Settings'}</Button>
                        {saveMsg && <div className="text-green-600 mt-2">{saveMsg}</div>}
                    </form>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
