import React, { useState, useEffect } from 'react';
import { Link, useForm } from '@inertiajs/react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import InputError from '@/components/input-error';
import { AlertCircle, CheckCircle2, FilePlus2, Loader2 } from 'lucide-react';
import { csrfHeaders } from '@/lib/csrf';

interface FileType {
    id: number;
    file_type: string;
    hash: string;
    original_name: string;
}

interface SessionCreatorProps {
    onSessionCreated: (quizId: number) => void;
}

export default function SessionCreator({ onSessionCreated }: SessionCreatorProps) {
    const [selectedHashes, setSelectedHashes] = useState<string[]>([]);
    const [availableFiles, setAvailableFiles] = useState<FileType[]>([]);
    const [message, setMessage] = useState('');
    const [isCreating, setIsCreating] = useState(false);

    const { data, setData, errors, reset } = useForm({
        title: '',
    });

    useEffect(() => {
        fetchFiles();
    }, []);

    const fetchFiles = async () => {
        try {
            const response = await fetch('/file/list', {
                headers: { 'Accept': 'application/json' },
                credentials: 'include',
            });
            const data = await response.json();
            const allFiles: FileType[] = [];
            const addFiles = (arr: any[], type: string) => {
                arr.forEach(f => allFiles.push({
                    ...f,
                    file_type: `App\\Models\\${type}`,
                    original_name: f.original_name || '',
                    hash: f.hash || '', // Ensure hash is present
                }));
            };
            addFiles(data.pdfs || [], 'PDF');
            addFiles(data.ppts || [], 'PPT');
            addFiles(data.pptxs || [], 'PPTX');
            addFiles(data.docs || [], 'DOC');
            addFiles(data.docxs || [], 'DOCX');
            setAvailableFiles(allFiles);
        } catch {
            setMessage('Failed to load available files.');
        }
    };

    const toggleHashSelection = (hash: string) => {
        setSelectedHashes(prev => 
            prev.includes(hash) ? prev.filter(h => h !== hash) : [...prev, hash]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedHashes.length === 0) {
            setMessage('Please select at least one file.');
            return;
        }
        setMessage('');
        setIsCreating(true);

        try {
            const formData = new FormData();
            formData.append('file_hashes', selectedHashes.join(','));
            formData.append('title', data.title);
            
            const response = await axios.post(route('studybuddy.upload'), formData, {
                headers: {
                    ...csrfHeaders(),
                    'Content-Type': 'multipart/form-data',
                }
            });

            if (response.data.quiz_id) {
                setMessage('Session created successfully!');
                onSessionCreated(response.data.quiz_id);
                reset('title');
                setSelectedHashes([]);
            } else {
                setMessage('Failed to create session: No quiz_id returned.');
            }
        } catch (err: any) {
            const errorMsg = err.response?.data?.message || 'An error occurred during session creation.';
            setMessage(errorMsg);
        } finally {
            setIsCreating(false);
        }
    };

    const isSuccessMessage = message.includes('success');

    return (
        <form onSubmit={handleSubmit} className="space-y-8">
            <fieldset className="space-y-3">
                <legend className="text-lg font-semibold">Pick your documents</legend>
                <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                    {selectedHashes.length === 0
                        ? 'Nothing selected yet.'
                        : `${selectedHashes.length} selected`}
                </p>

                {availableFiles.length > 0 ? (
                    <ul className="max-h-[50vh] divide-y overflow-y-auto border-y sm:max-h-96">
                        {availableFiles.map((file, idx) => {
                            const isSelected = selectedHashes.includes(file.hash);
                            const inputId = `file-${file.file_type}-${file.id}-${idx}`;
                            return (
                                <li key={inputId}>
                                    <label
                                        htmlFor={inputId}
                                        className={`flex min-h-14 cursor-pointer items-start gap-3 py-3 pr-2 pl-3 transition-colors duration-150 hover:bg-accent/60 ${
                                            isSelected ? 'margin-rule bg-accent/40' : ''
                                        }`}
                                    >
                                        <Checkbox
                                            id={inputId}
                                            checked={isSelected}
                                            onCheckedChange={() => toggleHashSelection(file.hash)}
                                            className="mt-1"
                                        />
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium">
                                                {file.original_name || 'Unnamed file'}
                                            </span>
                                            <span className="block text-sm text-muted-foreground">
                                                {file.file_type.split('\\').pop()}
                                            </span>
                                        </span>
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <div className="space-y-3 rounded border border-dashed p-5 sm:p-8">
                        <FilePlus2 className="size-6 text-muted-foreground" aria-hidden="true" />
                        <div className="space-y-1">
                            <p className="font-semibold">No documents yet</p>
                            <p className="text-muted-foreground">Upload a file first, then come back to build a session from it.</p>
                        </div>
                        <Button asChild variant="outline">
                            <Link href="/file/upload">Upload files</Link>
                        </Button>
                    </div>
                )}
            </fieldset>

            <div className="space-y-2">
                <Label htmlFor="title" className="text-lg font-semibold">Name this session</Label>
                <Input
                    id="title"
                    type="text"
                    value={data.title}
                    onChange={e => setData('title', e.target.value)}
                    placeholder="e.g. Finals prep: Computer Science"
                    required
                    className="h-11 max-w-md"
                />
                <InputError message={errors.title} />
            </div>

            <div className="space-y-4">
                <Button
                    type="submit"
                    size="lg"
                    className="min-h-12 w-full sm:w-auto"
                    disabled={isCreating || selectedHashes.length === 0}
                >
                    {isCreating ? (
                        <>
                            <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> Building your session
                        </>
                    ) : 'Start session'}
                </Button>

                {message && (
                    <p
                        className={`flex items-center gap-2 text-sm ${isSuccessMessage ? 'text-success' : 'text-destructive'}`}
                        role={isSuccessMessage ? 'status' : 'alert'}
                    >
                        {isSuccessMessage
                            ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                            : <AlertCircle className="size-4 shrink-0" aria-hidden="true" />}
                        {message}
                    </p>
                )}
            </div>
        </form>
    );
}
