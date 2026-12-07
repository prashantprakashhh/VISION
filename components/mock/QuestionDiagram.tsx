import { cn } from "@/lib/utils";
import { sanitizeSvgMarkup } from "@/lib/svg-safety";

type QuestionDiagramProps = {
  svg?: string | null;
  className?: string;
};

export function QuestionDiagram({ svg, className }: QuestionDiagramProps) {
  const safeSvg = sanitizeSvgMarkup(svg);
  if (!safeSvg) return null;

  return (
    <div className={cn("overflow-hidden rounded-xl border border-line-strong bg-white p-3", className)}>
      <div
        className="mx-auto max-h-[360px] [&_svg]:h-auto [&_svg]:max-h-[340px] [&_svg]:w-full"
        dangerouslySetInnerHTML={{ __html: safeSvg }}
      />
    </div>
  );
}