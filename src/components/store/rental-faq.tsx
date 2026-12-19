import { translate } from "@/lib/language";
import { T } from "./language-provider";
import { StaggeredFaq } from "./staggered-list";
import { ChevronDown } from "lucide-react";
export const rentalFaqs = [
  [
    "Is the outfit cleaned and pressed?",
    "Ask the store about cleaning and the condition of your chosen item. Check it together at collection; the store will confirm its care process.",
  ],
  [
    "What if I stain it or a seam comes loose?",
    "Take a photo and contact the store before treating it yourself. Any charge must follow the terms agreed at collection.",
  ],
  [
    "Can I try it on first?",
    "Add a fitting request to your booking. The store will confirm a time and suitable options before you visit.",
  ],
] as const;
export function FaqText({
  children,
  heading = false,
}: {
  children: string;
  heading?: boolean;
}) {
  return translate(children)
    .split(heading ? /(\b(?:nàng|Elmee)\b)/iu : /(\bnàng\b)/iu)
    .map((part, index) =>
      index % 2 ? (
        <span
          className={part === "Elmee" ? "store-faq-brand" : "store-faq-nang"}
          key={index}
        >
          {part}
        </span>
      ) : (
        part
      ),
    );
}

export function RentalFaq({ staggered = false }: { staggered?: boolean }) {
  const questions = rentalFaqs.map(([question, answer]) => (
    <details key={question}>
      <summary>
        <T>{question}</T>
        <ChevronDown aria-hidden="true" />
      </summary>
      <p>
        <FaqText>{answer}</FaqText>
      </p>
    </details>
  ));
  return staggered ? (
    <StaggeredFaq>{questions}</StaggeredFaq>
  ) : (
    <div className="store-faq-list">{questions}</div>
  );
}
