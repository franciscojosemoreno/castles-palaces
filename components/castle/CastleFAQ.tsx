import { FAQ } from '@/types';
import { inlineText } from '@/components/ui/InlineText';

interface CastleFAQProps {
  faqs: FAQ[];
}

// Native <details>/<summary>: every answer is always in the HTML (crawlers and the FAQPage JSON-LD
// see the same text), the browser handles open/close and keyboard (Enter/Space on the summary),
// and no client JavaScript is needed. The first question starts open, as before.
export default function CastleFAQ({ faqs }: CastleFAQProps) {
  return (
    <div className="space-y-2">
      {faqs.map((faq, index) => (
        <details key={index} open={index === 0} className="group border border-stone-200 rounded-lg overflow-hidden">
          <summary className="w-full flex items-center justify-between gap-4 p-4 text-left bg-white hover:bg-stone-50 transition-colors cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="font-medium text-[#1a1a1a] text-sm leading-snug">{faq.question}</span>
            <span className="text-[#c9a84c] text-lg flex-shrink-0" aria-hidden="true">
              <span className="group-open:hidden">+</span>
              <span className="hidden group-open:inline">−</span>
            </span>
          </summary>
          <div className="px-4 pb-4 text-sm text-stone-600 leading-relaxed bg-white border-t border-stone-100">
            <p className="pt-3">{inlineText(faq.answer)}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
