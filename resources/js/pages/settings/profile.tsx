import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { csrfHeaders } from '@/lib/csrf';
import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';

interface AiModel {
    id: number;
    name: string;
    required_params?: string[];
}

interface AiModelSetting {
    ai_model_id: number;
    is_active: boolean;
    has_key: boolean;
    params?: Record<string, string>;
}

interface ProfileProps {
    auth: { user: { name: string; email: string } };
    aiModels?: AiModel[];
    userAiModelSettings?: AiModelSetting[];
    [key: string]: unknown;
}

// The one param that is a credential: stored encrypted and never sent back to the browser.
const SECRET_PARAM = 'api_key';

export default function Profile() {
    const { auth, aiModels = [], userAiModelSettings = [] } = usePage<ProfileProps>().props;
    const [selectedModelId, setSelectedModelId] = useState<number>(aiModels[0]?.id ?? 0);
    const selectedModel = aiModels.find((m) => m.id === selectedModelId);
    const requiredParams = selectedModel?.required_params ?? [];
    const userSetting = userAiModelSettings.find((s) => s.ai_model_id === selectedModelId);
    const activeSetting = userAiModelSettings.find((s) => s.is_active);

    // The key field always starts blank, and blank means "keep the saved one".
    const paramsFor = (id: number): Record<string, string> => {
        const model = aiModels.find((m) => m.id === id);
        const saved = userAiModelSettings.find((s) => s.ai_model_id === id)?.params ?? {};
        const values: Record<string, string> = {};
        (model?.required_params ?? []).forEach((p) => {
            values[p] = p === SECRET_PARAM ? '' : (saved[p] ?? '');
        });
        return values;
    };
    const [params, setParams] = useState<Record<string, string>>(() => paramsFor(selectedModelId));
    const [saving, setSaving] = useState(false);
    const [saveMsg, setSaveMsg] = useState('');

    const { data, setData, patch, errors, processing } = useForm({
        name: auth.user.name,
        email: auth.user.email,
    });

    const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const id = Number(e.target.value);
        setSelectedModelId(id);
        setParams(paramsFor(id));
        setSaveMsg('');
    };

    const handleSaveAI = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSaveMsg('');
        const resp = await fetch('/settings/ai-model', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
            body: JSON.stringify({ ai_model_id: selectedModelId, params: JSON.stringify(params) }),
        });

        if (resp.ok) {
            setSaveMsg('AI settings saved.');
            setParams((prev) => ({ ...prev, [SECRET_PARAM]: '' }));
            router.reload({ only: ['userAiModelSettings'] });
        } else {
            const body = await resp.json().catch(() => null);
            setSaveMsg(`Failed to save AI settings.${body?.message ? ' ' + body.message : ''}`);
        }
        setSaving(false);
    };

    const handleRemoveAI = async () => {
        setSaving(true);
        const resp = await fetch(`/settings/ai-model/${selectedModelId}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json', ...csrfHeaders() },
        });
        setSaveMsg(resp.ok ? 'Saved key removed. The app default is used again.' : 'Failed to remove AI settings.');
        if (resp.ok) {
            setParams(paramsFor(selectedModelId));
            router.reload({ only: ['userAiModelSettings'] });
        }
        setSaving(false);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Profile settings', href: '/settings/profile' }]}>
            <Head title="Profile settings" />
            <SettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall title="Profile" description="Your name and email address" />
                    <form onSubmit={e => { e.preventDefault(); patch(route('profile.update')); }} className="space-y-6">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Name</Label>
                            <Input id="name" value={data.name} onChange={e => setData('name', e.target.value)} required autoComplete="name" />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input id="email" value={data.email} onChange={e => setData('email', e.target.value)} required type="email" autoComplete="email" />
                            <InputError message={errors.email} />
                        </div>
                        <Button disabled={processing}>Save profile</Button>
                    </form>
                </div>

                <div className="space-y-6">
                    <HeadingSmall title="AI model" description="Choose the model used to write your questions, and add its keys" />
                    <form onSubmit={handleSaveAI} className="space-y-6">
                        <div className="grid gap-2">
                            <Label htmlFor="ai_model">Model</Label>
                            <select
                                id="ai_model"
                                value={selectedModelId}
                                onChange={handleModelChange}
                                className="h-9 w-full rounded border bg-background px-3 focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                {aiModels.map((m) => (
                                    <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                            </select>
                        </div>
                        {requiredParams.map((param: string) => {
                            const isSecret = param === SECRET_PARAM;
                            const keySaved = isSecret && !!userSetting?.has_key;
                            return (
                                <div key={param} className="grid gap-2">
                                    <Label htmlFor={`param_${param}`}>{param.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</Label>
                                    <Input
                                        id={`param_${param}`}
                                        type={isSecret ? 'password' : 'text'}
                                        autoComplete="off"
                                        value={params[param] || ''}
                                        placeholder={keySaved ? 'Saved. Leave blank to keep it.' : undefined}
                                        onChange={e => setParams(prev => ({ ...prev, [param]: e.target.value }))}
                                        required={!keySaved}
                                    />
                                </div>
                            );
                        })}
                        <p className="text-sm text-muted-foreground">
                            {activeSetting
                                ? `In use: ${aiModels.find((m) => m.id === activeSetting.ai_model_id)?.name ?? 'your model'}. Keys are stored encrypted and never shown again.`
                                : 'No model of yours is in use, so the app default is used. Keys are stored encrypted and never shown again.'}
                        </p>
                        <div className="space-y-3">
                            <div className="flex gap-2">
                                <Button type="submit" disabled={saving}>{saving ? 'Saving' : 'Save AI settings'}</Button>
                                {userSetting && (
                                    <Button type="button" variant="outline" disabled={saving} onClick={handleRemoveAI}>Remove key</Button>
                                )}
                            </div>
                            {saveMsg && (
                                <p className={saveMsg.startsWith('Failed') ? 'font-medium text-destructive' : 'font-medium text-success'} role="status">{saveMsg}</p>
                            )}
                        </div>
                    </form>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
