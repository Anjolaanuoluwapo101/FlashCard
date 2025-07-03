import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState, useEffect } from 'react';
import axios from 'axios';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

export default function FileUpload() {
  const { data, setData, post, processing, errors, reset } = useForm({
    files: [] as File[],
  });

  const [message, setMessage] = useState('');
  const [fileErrors, setFileErrors] = useState<{ file: string; message: string }[]>([]);

  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  useEffect(() => {
    // Get CSRF cookie for Sanctum
    async () => {
      await axios.get('/sanctum/csrf-cookie', { withCredentials: true });
    }
  }, []);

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
      onError: (error: any) => {
        console.log(error)
        setMessage('An error occurred during file upload.');
      },
    });
  };

  return (
    <AuthLayout title="Upload Files" description="Upload multiple files for processing">
      <Head title="Upload Files" />
      <form onSubmit={submit} className="flex flex-col gap-6" encType="multipart/form-data">
        <div className="grid gap-2">
          <Label htmlFor="files">Select Files</Label>
          <Input
            id="files"
            name="files[]"
            type="file"
            multiple
            required
            // onChange={onFileChange}
            onChange={
              (e) => setData('files', e.target.files ? Array.from(e.target.files) : [])
            }
            disabled={processing}
          />
          <InputError message={errors.files} />
        </div>
        <Button type="submit" disabled={processing}>
          {processing ? 'Uploading...' : 'Upload'}
        </Button>
        {message && <p className="text-green-600">{message}</p>}
      </form>
    </AuthLayout>
  );
}
