import { useState, useEffect } from 'react';
import PDFReader from '@/components/pdf/PDFReader';

interface File {
    id: number;
    file_type: string;
    hash: string;
    original_name: string;
    stored_pdf_file_path?: string;
    fileChunkQuestions: any[];
}

export default function ReadBuddy() {
    const [pdf, setPdf] = useState<string | File>("https://www.orimi.com/pdf-test.pdf");
    const [files, setFiles] = useState<File[]>();
    const [selectedFile, setSelectedFile] = useState<File>();
    const [message, setMessage] = useState('');

    const handleHighlight = (data: any) => {
        console.log('User highlighted:', data.text);
    };

    useEffect(() => {
        fetch('/file/list', {
            headers: { 'Accept': 'application/json' },
            credentials: 'include',
        })
            .then(res => res.json())
            .then(data => {
                const allFiles: File[] = [];
                const addFiles = (arr: any[], type: string) => {
                    arr.forEach(f => allFiles.push({
                        ...f,
                    }));
                };
                addFiles(data.pdfs || [], 'PDF');
                addFiles(data.ppts || [], 'PPT');
                addFiles(data.pptxs || [], 'PPTX');
                addFiles(data.docs || [], 'DOC');
                addFiles(data.docxs || [], 'DOCX');
                setFiles(allFiles);
                console.log(allFiles);
            })
            .catch(() => setMessage('Failed to load files.'));
    }, []);

    const handleFileSelect = (file: File) => {
        console.log('Selected file:', file);
        setSelectedFile(file);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setPdf(file);
    };

    return (
        <div className="flex flex-col">
            <h1 className="text-3xl font-bold mb-6 text-center text-primary-foreground">ReadBuddy - PDF Reader</h1>

            <div className="mb-6">
                <label className="block mb-2 font-semibold text-secondary-foreground" htmlFor="fileInput">
                    Upload a PDF file
                </label>
                <input
                    id="fileInput"
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileChange}
                    className="block w-full rounded-md border border-border bg-background px-3 py-2 text-foreground shadow-sm placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition"
                />
            </div>

            {message && (
                <div className="mb-4 p-3 bg-destructive text-destructive-foreground rounded-md text-center font-medium w-full max-w-md">
                    {message}
                </div>
            )}

            <div className="flex flex-col md:flex-row md:space-x-6 w-full max-w-6xl">
                <div className="mb-6 md:mb-0 md:w-1/3">
                    <h2 className="text-xl font-semibold mb-3 text-secondary-foreground">Available Files</h2>
                    {files && files.length > 0 ? (
                        <ul className="space-y-2 max-h-60 overflow-y-auto border border-border rounded-md p-3 bg-card">
                            {files.map((file) => (
                                <li key={file.id}>
                                    <button
                                        onClick={() => handleFileSelect(file)}
                                        className={`w-full text-left px-4 py-2 rounded-md transition 
                                        ${selectedFile && selectedFile.hash === file.hash ? 'bg-primary text-primary-foreground font-semibold' : 'hover:bg-muted hover:text-muted-foreground'}`}
                                    >
                                        {file.original_name}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted-foreground italic">No files available.</p>
                    )}
                </div> {/* End of Available Files section */}

                <div className="border rounded-md p-4 bg-card min-h-[400px] md:w-2/3">
                    {selectedFile && selectedFile.stored_pdf_file_path ? (
                        <PDFReader src={"http://" + selectedFile.stored_pdf_file_path} />
                    ) : (
                        <p className="text-muted-foreground text-center mt-20 italic">Select a file to view its content here.</p>
                    )}
                </div> {/* End of PDFReader section */}
            </div> {/* End of flex-container */}
        </div>
    );
}
