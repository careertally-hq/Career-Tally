import { cn } from "@/lib/utils";

/** Split monogram: emerald C arc, T in the text color, amber rising tick. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" role="img" aria-label="Career Tally" className={cn("size-8 shrink-0", className)}>
      <path d="M16.85 6.85A7.6 7.6 0 1 0 16.6 17.85" className="stroke-success" strokeWidth="2.6" />
      <path d="M7.5 8.8H15.5V11.2H12.8V17H10.2V11.2H7.5V8.8Z" className="fill-foreground" />
      <path d="M16.6 8.6L21.2 4.0V6.6L16.6 11.2V8.6Z" className="fill-warning" />
    </svg>
  );
}
