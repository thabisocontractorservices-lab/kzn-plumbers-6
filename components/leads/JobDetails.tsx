import { Camera, X } from "lucide-react";

export const MAX_PHOTOS = 4;

type Details = {
  description: string;
  photos: { url: string }[];
  processing: boolean;
  issue: string | null;
  onDescription: (value: string) => void;
  onAdd: (files: FileList | null) => void;
  onRemove: (url: string) => void;
};

export function JobDetails({ description, photos, processing, issue, onDescription, onAdd, onRemove }: Details) {
  const full = photos.length >= MAX_PHOTOS;
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-[0.94rem] font-bold tracking-tight text-slate-900">
        Photos &amp; description <span className="text-sm font-normal text-slate-600">(optional)</span>
      </legend>
      <p className="mt-1 text-sm leading-5 text-slate-600" id="quote-tip">
        <strong className="text-emerald-900">Get a more accurate quote</strong><br />Upload clear photos and describe the problem. The more detail you provide, the better your plumber can estimate the cost and avoid unexpected expenses.
      </p>
      <div className="mt-2.5 grid gap-2.5 min-[510px]:grid-cols-[36%_minmax(0,1fr)]">
        <label className="relative flex min-h-[60px] items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-green-600 bg-green-50 px-1 py-2 text-center text-sm font-bold text-[#087a45] hover:bg-green-100 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand min-[510px]:flex-col min-[510px]:gap-1"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (!full && !processing) onAdd(e.dataTransfer.files); }}>
          <Camera size={24} aria-hidden />
          <span>{processing ? "Preparing…" : full ? "Photos added" : photos.length ? "Add more photos" : "Add photos"}</span>
          <span id="photo-status" aria-live="polite" className="text-[0.81rem] font-normal text-emerald-900">
            {photos.length ? photos.length + " of " + MAX_PHOTOS + " added" : "Up to " + MAX_PHOTOS + " photos"}
          </span>
          <input type="file" aria-label="Add photos" aria-describedby="quote-tip photo-status photo-privacy"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            accept="image/*" multiple disabled={processing || full}
            onChange={(e) => { onAdd(e.currentTarget.files); e.currentTarget.value = ""; }} />
        </label>
        <textarea id="desc" rows={3} maxLength={1500} aria-label="Job description" aria-describedby="quote-tip photo-privacy"
          className="input min-h-20 resize-y rounded-xl px-3 py-2.5 text-base leading-snug placeholder:text-slate-500"
          value={description} onChange={(e) => onDescription(e.target.value)}
          placeholder="Describe the problem, e.g. the kitchen sink drains slowly." />
      </div>
      {photos.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {photos.map((photo, i) => (
            <div key={photo.url} className="relative h-[72px] w-[72px] overflow-hidden rounded-xl border border-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element -- user-selected local preview */}
              <img src={photo.url} alt={"Job photo " + (i + 1)} className="h-full w-full object-cover" />
              <button type="button" disabled={processing} onClick={() => onRemove(photo.url)}
                className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/80 p-1.5 text-white focus-visible:outline-offset-0"
                aria-label={"Remove photo " + (i + 1)}><X aria-hidden size={16} /></button>
            </div>
          ))}
        </div>
      )}
      {issue && <p role="alert" className="mt-2 text-sm font-semibold text-red-800">{issue}</p>}
      <p className="mt-2 text-[0.81rem] leading-snug text-slate-600" id="photo-privacy">
        Plumbers see these before accepting. Leave out contact details, exact addresses and personal documents.
      </p>
    </fieldset>
  );
}
