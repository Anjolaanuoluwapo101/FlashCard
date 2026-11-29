import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState, useEffect } from 'react';
import axios from 'axios';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Upload, Plus, Folder } from 'lucide-react';

interface Module {
  id: number;
  name: string;
  description?: string;
}

export default function FileUpload() {
  const { data, setData, post, processing, errors, reset } = useForm({
    files: [] as File[],
    module_id: '' as string | number,
    new_module_name: '',
  });

  const [message, setMessage] = useState('');
  const [modules, setModules] = useState<Module[]>([]);
  const [showNewModuleInput, setShowNewModuleInput] = useState(false);
  const [uploadedFileIds, setUploadedFileIds] = useState<number[]>([]);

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
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        },
        credentials: 'include',
        body: JSON.stringify({ name }),
      });
      if (response.ok) {
        const result = await response.json();
        setModules(prev => [...prev, result.module]);
        setShowNewModuleInput(false);
        setData('new_module_name', '');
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
      const selectedFiles = Array.from(e.target.files);
      if (selectedFiles.length > maxFiles) {
        setMessage(`You can upload a maximum of ${maxFiles} files at a time.`);
        setData('files', []);
        return;
      }
      for (const file of selectedFiles) {
        if (!allowedTypes.includes(file.type)) {
          setMessage('Only PDF, PPTX, and DOCX files are allowed.');
          setData('files', []);
          return;
        }
        if (file.size > maxSizeMB * 1024 * 1024) {
          setMessage(`File size must not exceed ${maxSizeMB}MB.`);
          setData('files', []);
          return;
        }
      }
      setData('files', selectedFiles);
    }
  };

  const submit: FormEventHandler = async (e) => {
    e.preventDefault();
    if (data.files.length === 0) {
      setMessage('Please select at least one file to upload.');
      return;
    }
    if (!data.module_id) {
      setMessage('Please select or create a module.');
      return;
    }

    setMessage('');
    const formData = new FormData();
    data.files.forEach((file, index) => {
      formData.append(`files[${index}]`, file);
    });
    formData.append('module_id', String(data.module_id));

    try {
      const response = await axios.post(route('file.upload'), formData, {
        headers: {
          'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
          'Accept': 'application/json',
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success !== false) {
        // Collect uploaded file IDs from response
        const results = response.data.results || [];
        const ids = results
          .map((r: any) => r.existing?.id)
          .filter((id: any) => id);
        setUploadedFileIds(ids);

        // Redirect to FileManipulation with module pre-selected
        const params = new URLSearchParams({
          module_id: String(data.module_id),
          ...(ids.length > 0 ? { file_ids: ids.join(',') } : {}),
        });
        window.location.href = `/file/show?${params.toString()}`;
      } else {
        setMessage(response.data.message || 'An error occurred during file upload.');
      }
    } catch (err: any) {
      setMessage(err.response?.data?.message || 'An error occurred during file upload.');
    }
  };

  const handleModuleSelect = (value: string) => {
    setData('module_id', value);
    if (value === 'new') {
      setShowNewModuleInput(true);
    } else {
      setShowNewModuleInput(false);
    }
  };

  const handleNewModuleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setData('new_module_name', e.target.value);
  };

  return (
    <AppLayout breadcrumbs={[{ title: 'Upload Files', href: '/file/upload' }]}>
      <Head title="Upload Files" />

      <div className="max-w-2xl mx-auto p-6">
        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 p-8 text-center">
            <div className="mx-auto w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <Upload className="text-primary w-6 h-6" />
            </div>
            <CardTitle className="text-2xl font-bold text-slate-800">Upload Documents</CardTitle>
            <CardDescription className="text-slate-500">
              Select PDF, PowerPoint, or Word documents to generate quizzes.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-8">
            <form onSubmit={submit} className="space-y-6">
              {/* Module Selection */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Folder className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Select Module</h3>
                </div>
                <div className="space-y-3">
                  <Select
                    value={String(data.module_id)}
                    onValueChange={handleModuleSelect}
                  >
                    <SelectTrigger className="h-11 border-slate-200">
                      <SelectValue placeholder="Choose a module..." />
                    </SelectTrigger>
                    <SelectContent>
                      {modules.map((m) => (
                        <SelectItem key={m.id} value={String(m.id)}>
                          {m.name}
                        </SelectItem>
                      ))}
                      <SelectItem value="new">
                        <Folder className="w-3.5 h-3.5 mr-2" /> Create New Module
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {showNewModuleInput && (
                    <div className="flex gap-2">
                      <Input
                        id="new_module_name"
                        name="new_module_name"
                        value={data.new_module_name}
                        onChange={handleNewModuleNameChange}
                        placeholder="Module name (e.g. Biology 101)"
                        className="border-slate-200 focus:ring-primary h-11 flex-1"
                      />
                      <Button
                        type="button"
                        onClick={async () => {
                          if (!data.new_module_name.trim()) return;
                          const id = await createModule(data.new_module_name);
                          if (id) {
                            setData('module_id', id);
                            setShowNewModuleInput(false);
                          }
                        }}
                        disabled={!data.new_module_name.trim() || processing}
                      >
                        Create
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* File Selection */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Upload className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Select Files</h3>
                </div>
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-10 hover:border-primary hover:bg-blue-50/50 transition-all cursor-pointer relative group">
                  <Input
                    id="files"
                    name="files[]"
                    type="file"
                    multiple
                    required
                    onChange={onFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                    disabled={processing}
                  />
                  <div className="text-center space-y-2">
                    <p className="font-bold text-slate-700 group-hover:text-primary transition-colors">
                      {data.files.length > 0 ? `${data.files.length} file(s) selected` : 'Click to select files'}
                    </p>
                    <p className="text-xs text-slate-400">
                      PDF, PPTX, DOCX (Max {maxFiles} files, {maxSizeMB}MB each)
                    </p>
                  </div>
                </div>

                {data.files.length > 0 && (
                  <ul className="text-sm text-slate-600 space-y-1 mt-4">
                    {data.files.map((file, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-primary rounded-full" />
                        {file.name} ({Math.round(file.size / 1024)}KB)
                      </li>
                    ))}
                  </ul>
                )}

                <InputError message={errors.files} />
                <InputError message={errors.module_id} />
              </div>

              <div className="flex flex-col gap-4">
                <Button
                  type="submit"
                  disabled={processing || data.files.length === 0 || !data.module_id}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-lg shadow-sm"
                >
                  {processing ? 'Processing...' : 'Upload & Create Quiz'}
                </Button>

                {message && (
                  <p className={`text-center text-sm font-bold ${message.includes('success') || message.includes('uploaded') ? 'text-lime-600' : 'text-red-500'}`}>
                    {message}
                  </p>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
