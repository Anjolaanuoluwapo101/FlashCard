import { Card, CardContent } from '@/components/ui/card';
import { Loader2, BookOpen } from 'lucide-react';
import React from 'react';

interface FileStatusDisplayProps {
  isLoading: boolean;
  hasFiles: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  emptyIcon?: React.ElementType; // Icon for empty state
  loadingIcon?: React.ElementType; // Icon for loading state
  emptyCallToAction?: React.ReactNode;
  children: React.ReactNode;
  childrenWrapperClassName?: string; // New prop name: class for the wrapper around children when files are present
  statusCardClassName?: string; // New prop name: class for the Card when empty/loading
}

export default function FileStatusDisplay({
  isLoading,
  hasFiles,
  loadingMessage = 'Loading items...',
  emptyMessage = 'No items found.',
  emptyIcon: EmptyIcon = BookOpen,
  loadingIcon: LoadingIcon = Loader2,
  emptyCallToAction,
  children,
  childrenWrapperClassName,
  statusCardClassName,
}: FileStatusDisplayProps) {
  if (isLoading) {
    return (
      <Card className={`border-dashed border-slate-300 bg-slate-50/50 ${statusCardClassName}`}>
        <CardContent className="p-8 flex flex-col items-center justify-center text-slate-400">
          <LoadingIcon className="w-6 h-6 animate-spin mb-2 text-primary" />
          <p className="font-bold text-xs uppercase tracking-widest text-slate-500">{loadingMessage}</p>
        </CardContent>
      </Card>
    );
  }

  if (!hasFiles) {
    return (
      <Card className={`border-dashed border-slate-300 bg-slate-50/50 ${statusCardClassName}`}>
        <CardContent className="p-6 text-center text-slate-400 italic text-sm">
          <EmptyIcon className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="font-bold text-slate-500">{emptyMessage}</p>
          {emptyCallToAction && (
            <div className="mt-2">
              {emptyCallToAction}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // If there are files and not loading, render the children,
  // optionally wrapped in a div with childrenWrapperClassName
  return childrenWrapperClassName ? <div className={childrenWrapperClassName}>{children}</div> : <>{children}</>;
}
