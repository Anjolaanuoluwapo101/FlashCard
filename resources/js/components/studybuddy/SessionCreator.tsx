import React, { useState, useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import InputError from '@/components/input-error';
import { FilePlus2, ListChecks, Loader2 } from 'lucide-react';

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
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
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

    return (
        <div className="space-y-10">
            <div className="flex items-center gap-3">
                <div className="bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold">1</div>
                <h3 className="text-xl font-bold text-slate-800">Configure Materials</h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-10">
                <div className="space-y-4">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                        <ListChecks className="w-3.5 h-3.5" />
                        Select Source Documents
                    </Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[350px] overflow-y-auto p-4 border-2 border-slate-100 rounded-3xl bg-slate-50/30 shadow-inner">
                        {availableFiles.length > 0 ? (
                            availableFiles.map((file, idx) => {
                                const isSelected = selectedHashes.includes(file.hash);
                                return (
                                    <div 
                                        key={`${file.file_type}-${file.id}-${idx}`} 
                                        className={`flex items-start p-4 border-2 rounded-2xl transition-all cursor-pointer hover:bg-white group ${isSelected ? 'border-primary bg-white shadow-md ring-1 ring-primary/10' : 'border-slate-100'}`}
                                        onClick={() => toggleHashSelection(file.hash)}
                                    >
                                        <Checkbox
                                            id={`file-${file.id}`}
                                            checked={isSelected}
                                            onCheckedChange={() => toggleHashSelection(file.hash)}
                                            onClick={(e) => e.stopPropagation()}
                                            className="mt-1 border-slate-300 data-[state=checked]:bg-primary"
                                        />
                                        <div className="ml-4">
                                            <label htmlFor={`file-${file.id}`} className="font-bold text-slate-700 cursor-pointer group-hover:text-primary transition-colors text-sm">
                                                {file.original_name || 'Unnamed File'}
                                            </label>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-tighter">
                                                {file.file_type.split('\\').pop()} • {file.hash.substring(0, 8)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="col-span-full py-12 flex flex-col items-center justify-center text-slate-300">
                                <FilePlus2 className="w-10 h-10 mb-2 opacity-20" />
                                <p className="text-sm font-medium italic">No documents available.</p>
                            </div>
                        )}
                    </div>
                </div>
                
                <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold">2</div>
                        <h3 className="text-xl font-bold text-slate-800">Finalize Session</h3>
                    </div>
                    
                    <div className="space-y-2">
                        <Label htmlFor="title" className="font-bold text-slate-700">Give your session a name</Label>
                        <Input
                            id="title"
                            type="text"
                            value={data.title}
                            onChange={e => setData('title', e.target.value)}
                            placeholder="e.g. Finals Prep: Computer Science"
                            required
                            className="h-12 border-slate-200 focus:ring-primary rounded-xl font-bold text-slate-800"
                        />
                        <InputError message={errors.title} />
                    </div>
                </div>

                <div className="pt-2">
                    <Button 
                        type="submit" 
                        disabled={isCreating || selectedHashes.length === 0} 
                        className="w-full h-14 text-sm font-black uppercase tracking-widest bg-primary hover:bg-primary/90 text-white rounded-2xl shadow-xl shadow-blue-100 transition-all active:scale-95"
                    >
                        {isCreating ? (
                            <span className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" /> Starting AI Session...
                            </span>
                        ) : 'Launch Study Buddy'}
                    </Button>
                    
                    {message && (
                        <p className={`mt-6 text-sm text-center font-bold uppercase tracking-widest ${message.includes('success') ? 'text-lime-600' : 'text-red-500'}`}>
                            {message}
                        </p>
                    )}
                </div>
            </form>
        </div>
    );
}
