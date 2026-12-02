import { Loader2, BookOpen } from 'lucide-react';
import React from 'react';

interface FileStatusDisplayProps {
  isLoading: boolean;
  hasFiles: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  emptyIcon?: React.ElementType;
  loadingIcon?: React.ElementType;
  emptyCallToAction?: React.ReactNode;
  children: React.ReactNode;
  /** Class for the wrapper around children when files are present. */
  childrenWrapperClassName?: string;
  /** Class for the loading and empty blocks. */
  statusCardClassName?: string;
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
  statusCardClassName = '',
}: FileStatusDisplayProps) {
  if (isLoading) {
    return (
      <p className={`flex items-center justify-center gap-2 text-muted-foreground ${statusCardClassName}`} role="status">
        <LoadingIcon className="size-4 motion-safe:animate-spin" aria-hidden="true" />
        {loadingMessage}
      </p>
    );
  }

  if (!hasFiles) {
    return (
      <div className={`space-y-2 rounded border border-dashed p-8 ${statusCardClassName}`}>
        <EmptyIcon className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">{emptyMessage}</p>
        {emptyCallToAction}
      </div>
    );
  }

  return childrenWrapperClassName ? <div className={childrenWrapperClassName}>{children}</div> : <>{children}</>;
}
