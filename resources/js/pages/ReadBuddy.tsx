import PdfReactPdf from '@/components/pdf/PDFReader';
// Import React useState hook for managing component state
import { useState } from 'react';
// Import the PDFReader2 component to display PDF files with enhanced features
import PDFReader from '@/components/pdf/PDFReader2';

//create a component 

// ReadBuddy component allows users to upload and read PDF files with text highlighting support
export default function ReadBuddy() {
    // State to hold the current PDF source, initialized with a sample PDF URL
    const [pdf, setPdf] = useState<string | File>("https://www.orimi.com/pdf-test.pdf");

    // Callback function triggered when user highlights text in the PDF
    const handleHighlight = (data: any) => {
        // Log the highlighted text to the console
        console.log('User highlighted:', data.text);
        // Placeholder: You can send the highlighted data to a backend server here (e.g., Laravel)
    };

    // Handler for file input change event to update the PDF source with the selected file
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setPdf(file);
    };

    // Render file input and PDFReader component
    return (
        <div>
            {/* File input to allow user to select a PDF file from their device */}
            <input type="file" accept="application/pdf" onChange={handleFileChange} style={{ marginBottom: 16 }} />
            {/* PDFReader component displays the selected PDF and handles text highlighting */}
            <PDFReader
                src={pdf}
                onHighlight={handleHighlight}
            />
        </div>
    )
}
