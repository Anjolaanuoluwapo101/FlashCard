import { Head } from '@inertiajs/react';
import { FormEventHandler, useState, useEffect } from 'react';
import axios from 'axios';
import { csrfHeaders } from '@/lib/csrf';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { Label } from '@/components/ui/label';
import { Upload, Loader2 } from 'lucide-react';

interface Module {
  id: number;
  name: string;
  description?: string;
}

interface UploadResult {
  existing?: { id: number };
  message?: string;
}

export default function FileUpload() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [moduleId, setModuleId] = useState<string>('');
  const [newModuleName, setNewModuleName] = useState('');
  const [message, setMessage] = useState('');
  const [modules, setModules] = useState<Module[]>([]);
  const [showNewModuleInput, setShowNewModuleInput] = useState(false);
  const [uploading, setUploading] = useState(false);

  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  const maxFiles = 2;
  const maxSizeMB = 5;

  useEffect(() => {
    fetchModules();
  }, []);

  const fetchModules = async () => {
    try {
      const response = await fetch(route('module.index'), {
        headers: { 'Accept': 'application/json' },
        credentials: 'include',
      });
      if (response.ok) {
        const result = await response.json();
        setModules(result.modules || []);
      }
    } catch (err) {
      console.error('Failed to fetch modules:', err);
    }
  };

  const createModule = async (name: string) => {
    try {
      const response = await fetch(route('module.store'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...csrfHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify({ name }),
      });
      if (response.ok) {
        const result = await response.json();
        setModules(prev => [...prev, result.module]);
        setShowNewModuleInput(false);
        setNewModuleName('');
        return result.module.id;
      }
    } catch (err) {
      console.error('Failed to create module:', err);
    }
    return null;
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage('');
    if (e.target.files && e.target.files.length > 0) {
      const picked = Array.from(e.target.files);
      if (picked.length > maxFiles) {
        setMessage(`You can upload a maximum of ${maxFiles} files at a time.`);
        setSelectedFiles([]);
        return;
      }
      for (const file of picked) {
        if (!allowedTypes.includes(file.type)) {
          setMessage('Only PDF, PPTX, and DOCX files are allowed.');
          setSelectedFiles([]);
          return;
        }
        if (file.size > maxSizeMB * 1024 * 1024) {
          setMessage(`File size must not exceed ${maxSizeMB}MB.`);
          setSelectedFiles([]);
          return;
        }
      }
      setSelectedFiles(picked);
    }
  };

  const submit: FormEventHandler = async (e) => {
    e.preventDefault();

    if (selectedFiles.length === 0) {
      setMessage('Please select at least one file to upload.');
      return;
    }
    if (!moduleId) {
      setMessage('Please select or create a module.');
      return;
    }

    setMessage('');
    setUploading(true);
    const formData = new FormData();
    selectedFiles.forEach((file, index) => {
      formData.append(`files[${index}]`, file);
    });
    formData.append('module_id', moduleId);

    try {
      const response = await axios.post(route('file.upload'), formData, {
        // axios needs this to send the session cookie, or Laravel sees a new
        // session and rejects the CSRF token. (fetch uses same-origin by default.)
        withCredentials: true,
        headers: {
          ...csrfHeaders(),
          'Accept': 'application/json',
          'Content-Type': 'multipart/form-data',
        },
      });

      // Collect uploaded file IDs from the response so the next step can pre-select them
      const results: UploadResult[] = response.data.results || [];
      const ids = results
        .map((r) => r.existing?.id)
        .filter((id): id is number => typeof id === 'number');

      // The server answers 200 even when a file failed to process, so a missing
      // record is the only reliable sign of failure. Stay here and say why
      // instead of landing on an empty list.
      if (ids.length === 0) {
        const reasons = results.map((r) => r.message).filter(Boolean).join(' ');
        setMessage(reasons || 'None of the files could be processed.');
        setUploading(false);
        return;
      }

      const params = new URLSearchParams({ module_id: moduleId });
      if (ids.length > 0) {
        params.set('file_ids', ids.join(','));
      }
      window.location.href = `/file/show?${params.toString()}`;
    } catch (err) {
      const data = (err as { response?: { data?: { message?: string; error?: string; errors?: Record<string, string[]> } } }).response?.data;
      const firstValidationError = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
      setMessage(firstValidationError || data?.message || data?.error || 'An error occurred during file upload.');
      setUploading(false);
    }
  };

  const handleModuleSelect = (value: string) => {
    setModuleId(value);
    if (value === 'new') {
      setShowNewModuleInput(true);
    } else {
      setShowNewModuleInput(false);
    }
  };

  const handleNewModuleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewModuleName(e.target.value);
  };

  const uploadFailed = message !== '';

  return (
    <AppLayout breadcrumbs={[{ title: 'Upload Files', href: '/file/upload' }]}>
      <Head title="Upload Files" />

      <div className="mx-auto w-full max-w-2xl space-y-8 px-4 py-6 sm:space-y-10 sm:p-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold sm:text-3xl">Upload documents</h1>
          <p className="text-muted-foreground">Add PDF, PowerPoint or Word files, then turn them into quizzes.</p>
        </header>

        <form onSubmit={submit} className="space-y-10">
          <section className="space-y-3" aria-labelledby="upload-module">
            <h2 id="upload-module" className="border-b pb-2 text-lg font-semibold">1. Choose a module</h2>
            <Label htmlFor="module" className="sr-only">Module</Label>
            <Select value={moduleId} onValueChange={handleModuleSelect}>
              <SelectTrigger id="module">
                <SelectValue placeholder="Choose a module" />
              </SelectTrigger>
              <SelectContent>
                {modules.map((m) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>
                ))}
                <SelectItem value="new">Create a new module</SelectItem>
              </SelectContent>
            </Select>
            {showNewModuleInput && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Label htmlFor="new_module_name" className="sr-only">New module name</Label>
                <Input
                  id="new_module_name"
                  name="new_module_name"
                  value={newModuleName}
                  onChange={handleNewModuleNameChange}
                  placeholder="Module name, e.g. Biology 101"
                  className="h-11 flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={async () => {
                    if (!newModuleName.trim()) return;
                    const id = await createModule(newModuleName);
                    if (id) {
                      setModuleId(String(id));
                      setShowNewModuleInput(false);
                    }
                  }}
                  disabled={!newModuleName.trim() || uploading}
                >
                  Create
                </Button>
              </div>
            )}
          </section>

          <section className="space-y-3" aria-labelledby="upload-files">
            <h2 id="upload-files" className="border-b pb-2 text-lg font-semibold">2. Choose files</h2>
            <div className="relative flex flex-col items-center justify-center gap-2 rounded border border-dashed p-6 text-center sm:p-10 transition-colors duration-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring hover:border-primary hover:bg-accent/40">
              <Upload className="size-6 text-muted-foreground" aria-hidden="true" />
              <Label htmlFor="files" className="cursor-pointer text-base font-medium">
                {selectedFiles.length > 0 ? `${selectedFiles.length} ${selectedFiles.length === 1 ? 'file' : 'files'} selected` : 'Tap to choose files'}
              </Label>
              <p className="text-sm text-muted-foreground tabular-nums">
                PDF, PPTX or DOCX. Up to {maxFiles} files, {maxSizeMB}MB each.
              </p>
              <Input
                id="files"
                name="files[]"
                type="file"
                multiple
                accept=".pdf,.pptx,.docx"
                onChange={onFileChange}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                disabled={uploading}
              />
            </div>

            {selectedFiles.length > 0 && (
              <ul className="divide-y border-y">
                {selectedFiles.map((file, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-2">
                    <span className="min-w-0 truncate">{file.name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{Math.round(file.size / 1024).toLocaleString()} KB</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="space-y-3">
            <Button type="submit" size="lg" className="min-h-12 w-full sm:w-auto" disabled={uploading || selectedFiles.length === 0 || !moduleId}>
              {uploading && <Loader2 className="motion-safe:animate-spin" aria-hidden="true" />}
              {uploading ? 'Processing your files' : 'Upload and continue'}
            </Button>
            {uploadFailed && (
              <p className="margin-rule py-2 pl-4 font-medium text-destructive" role="alert">{message}</p>
            )}
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
