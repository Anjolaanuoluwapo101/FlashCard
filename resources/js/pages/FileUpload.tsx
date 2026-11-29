import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState, useEffect } from 'react';
import axios from 'axios';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Upload } from 'lucide-react';

export default function FileUpload() {
  const { data, setData, post, processing, errors, reset } = useForm({
    files: [] as File[],
  });

  const [message, setMessage] = useState('');

  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage('');
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files);
      for (const file of selectedFiles) {
        if (!allowedTypes.includes(file.type)) {
          setMessage('Only PDF, PPT, PPTX, DOC, and DOCX files are allowed.');
          setData('files', []);
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          setMessage('File size must not exceed 10MB.');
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
    post(route('file.upload'), {
      forceFormData: true,
      headers: {
        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
        'Accept': 'application/json',
        'Content-Type': 'multipart/form-data',
      },
      onSuccess: () => {
        setMessage('Files uploaded successfully.');
        reset('files');
      },
      onError: () => {
        setMessage('An error occurred during file upload.');
      },
    });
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
              <div className="space-y-4">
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
                      {data.files.length > 0 ? `${data.files.length} file(s) selected` : 'Click to select or drag and drop'}
                    </p>
                    <p className="text-xs text-slate-400">PDF, PPTX, DOCX (Max 10MB each)</p>
                  </div>
                </div>
                
                {data.files.length > 0 && (
                  <ul className="text-sm text-slate-600 space-y-1 mt-4">
                    {data.files.map((file, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 bg-primary rounded-full" />
                        {file.name}
                      </li>
                    ))}
                  </ul>
                )}
                
                <InputError message={errors.files} />
              </div>

              <div className="flex flex-col gap-4">
                <Button 
                  type="submit" 
                  disabled={processing || data.files.length === 0}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold h-12 rounded-lg shadow-sm"
                >
                  {processing ? 'Processing...' : 'Start Upload'}
                </Button>
                
                {message && (
                  <p className={`text-center text-sm font-bold ${message.includes('success') ? 'text-lime-600' : 'text-red-500'}`}>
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
