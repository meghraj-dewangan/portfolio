export function UploadProgress({ value }) {
  return (
    <div className="w-full max-w-48 px-4 text-center">
      <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={value}>
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-2 text-xs font-medium text-muted">{value < 100 ? `Uploading ${value}%` : 'Processing…'}</p>
    </div>
  );
}
