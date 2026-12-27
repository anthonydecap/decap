/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { type FC, useId, useState } from "react";
import { PrismicNextLink } from "@prismicio/next";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn, FadeInStagger } from "@/components/FadeIn";
import clsx from "clsx";

const components: JSXMapSerializer = {
  hyperlink: ({ node, children }) => {
    return <PrismicNextLink field={node.data}>{children}</PrismicNextLink>;
  },
  label: ({ node, children }) => {
    if (node.data.label === "codespan") {
      return <code className="rounded bg-neutral-100 px-1 py-0.5 text-sm font-mono text-neutral-700">{children}</code>;
    }
  },
};

interface FAQItemProps {
  question: string;
  answer: any;
  isOpen: boolean;
  onToggle: () => void;
  index: number;
}

const FAQItem: FC<FAQItemProps> = ({ question, answer, isOpen, onToggle, index }) => {
  const id = useId();
  const buttonId = `${id}-question`;
  const panelId = `${id}-answer`;

  return (
    <div className="group">
      <div className={clsx(
        "relative overflow-hidden rounded-2xl transition-[background-color,border-color,box-shadow] duration-300 ease-in-out",
        isOpen
          ? "border border-neutral-200 bg-white shadow-lg"
          : "bg-neutral-50/50 hover:bg-white hover:shadow-md"
      )}>
        <h3>
          <button
            type="button"
            id={buttonId}
            onClick={onToggle}
            aria-expanded={isOpen}
            aria-controls={panelId}
            className={clsx(
              "flex w-full items-center justify-between text-left transition-colors duration-300",
              isOpen ? "p-6 pb-4" : "p-6 hover:bg-neutral-50/50"
            )}
          >
            <span className="flex items-start gap-4">
              {/* Question number */}
              <span aria-hidden="true" className={clsx(
                "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300",
                isOpen
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-200 text-neutral-600 group-hover:bg-neutral-300"
              )}>
                {index + 1}
              </span>

              {/* Question text */}
              <span className="font-display text-lg font-semibold text-neutral-950 leading-relaxed">
                {question}
              </span>
            </span>

            {/* Animated chevron icon */}
            <span aria-hidden="true" className="flex-shrink-0 ml-4">
              <span className={clsx(
                "flex h-8 w-8 items-center justify-center rounded-full transition-[background-color,color,transform] duration-300",
                isOpen
                  ? "bg-neutral-900 text-white rotate-180"
                  : "bg-neutral-200 text-neutral-600 group-hover:bg-neutral-300"
              )}>
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </span>
            </span>
          </button>
        </h3>

        {/* grid-rows 0fr -> 1fr animates to the real content height, so long answers are never cut off.
            inert removes a closed answer from the tab order and the accessibility tree. */}
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          inert={isOpen ? undefined : true}
          className={clsx(
            "grid transition-[grid-template-rows,opacity] duration-500 ease-in-out motion-reduce:transition-none",
            isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="px-6 pb-6">
              <div className="ml-12 rounded-lg bg-neutral-50/50 p-4">
                <div className="prose prose-neutral max-w-none text-neutral-600 leading-relaxed">
                  <PrismicRichText field={answer} components={components} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Component for "CoreFaq" Slices.
 */
const CoreFaq: FC<SliceComponentProps<any>> = ({ slice }) => {
  const { title, eyebrow, description } = slice.primary;
  const background_color = (slice.primary as { background_color?: string }).background_color;
  const bgColor = background_color || "#ffffff";
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div style={{ backgroundColor: bgColor }}>
      <Container className="py-16 sm:py-24 lg:py-32">
        {(title || eyebrow || description) && (
          <FadeIn className="mx-auto mb-12 max-w-3xl text-center lg:mb-16">
            {eyebrow && (
              <span className="mb-4 block font-display text-base font-semibold text-neutral-950">
                {eyebrow}
              </span>
            )}
            {title && (
              <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl">
                {title}
              </h2>
            )}
            {description && (
              <div className="mt-6 text-lg leading-relaxed text-neutral-600">
                <PrismicRichText field={description} components={components} />
              </div>
            )}
          </FadeIn>
        )}

        <FadeInStagger faster>
          <div className="mx-auto max-w-3xl space-y-4">
            {slice.items.map((item: any, index: number) => (
              <FadeIn key={index}>
                <FAQItem
                  question={item.question || ""}
                  answer={item.answer}
                  isOpen={openIndex === index}
                  onToggle={() => toggleFAQ(index)}
                  index={index}
                />
              </FadeIn>
            ))}
          </div>
        </FadeInStagger>
      </Container>
    </div>
  );
};

export default CoreFaq; 