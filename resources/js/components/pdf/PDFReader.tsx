// // PdfReader.jsx
// import { useEffect } from 'react';
// import { Viewer, Worker } from '@react-pdf-viewer/core';
// import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
// import '@react-pdf-viewer/core/lib/styles/index.css';
// import '@react-pdf-viewer/default-layout/lib/styles/index.css';

// export default function PdfReader({ fileUrl, onHighlight }) {
//     const defaultLayoutPluginInstance = defaultLayoutPlugin();

//     useEffect(() => {
//         const handleSelection = () => {
//             const selection = window.getSelection();
//             const text = selection.toString().trim();
//             if (text) {
//                 const range = selection.getRangeAt(0);
//                 const rect = range.getBoundingClientRect();

//                 // Optional callback to parent
//                 if (onHighlight) {
//                     onHighlight({
//                         text,
//                         position: {
//                             top: rect.top,
//                             left: rect.left,
//                             width: rect.width,
//                             height: rect.height,
//                         },
//                     });
//                 }

//                 console.log('📌 Text:', text);
//                 console.log('📐 Rect:', rect);
//             }
//         };

//         document.addEventListener('mouseup', handleSelection);
//         return () => document.removeEventListener('mouseup', handleSelection);
//     }, [onHighlight]);

//     return (
//         <div style={{ height: '100vh' }}>
//             <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
//                 <Viewer fileUrl={fileUrl} plugins={[defaultLayoutPluginInstance]} />
//             </Worker>
//         </div>
//     );
// }


// import PdfReader from '@/components/pdf/PDFReader';

// function App() {
//     const handleHighlight = (data) => {
//         console.log('User highlighted:', data.text);
//         // TODO: Save to backend (text + position)
//     };

//     return (
//         <div>
//             <PdfReader
//                 fileUrl="C:\Users\AJ\Downloads\test.pdf"
//                 onHighlight={handleHighlight}
//             />
//         </div>
//     );
// }



// import "react-pdf/dist/Page/TextLayer.css";
// import "react-pdf/dist/Page/AnnotationLayer.css";
import { useState } from "react";
import { Document, Page } from "react-pdf";
import { pdfjs } from "react-pdf";

export interface PdfProps {
    src: string;
    height?: number;
}


// pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

export default function PdfReactPdf({ src }: PdfProps) {
    const [numPages, setNumPages] = useState<number>();
    const [pageNumber, setPageNumber] = useState<number>(1);

    function onDocumentLoadSuccess({ numPages }: { numPages: number }): void {
        setNumPages(numPages);
    }

    function nextPage() {
        setPageNumber(pageNumber + 1);
    }

    function prevPage() {
        setPageNumber(pageNumber - 1);
    }

    return (
        <div style={{ width: "100%", height: "100%" }}>
            <button onClick={prevPage} disabled={pageNumber <= 1}>
                Previous
            </button>
            <button onClick={nextPage} disabled={pageNumber >= (numPages ?? -1)}>
                Next
            </button>
            <Document
                file={src}
                onLoadSuccess={onDocumentLoadSuccess}
                onContextMenu={(e) => e.preventDefault()}
                className="my-react-pdf"
            >
                <Page
                    pageNumber={pageNumber}
                    renderTextLayer={true}
                    renderAnnotationLayer={false}
                />
            </Document>
            <p>
                Page {pageNumber} of {numPages}
            </p>
        </div>
    );
}