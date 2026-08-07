import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "How does the free trial work?",
    answer:
      "Start with a 14-day free trial of the Professional plan. No credit card required. After the trial, choose the plan that fits your business or continue with the free Starter plan.",
  },
  {
    question: "Can I use Clockee for multiple locations?",
    answer:
      "Yes! Clockee supports unlimited locations on Professional and Business plans. Each location can have its own services, staff, and booking page.",
  },
  {
    question: "How do AI Agents work?",
    answer:
      "Our AI agents are powered by Google Gemini and can be trained on your business knowledge base. They handle customer inquiries, manage bookings, and provide scheduling analytics — 24/7.",
  },
  {
    question: "Which messaging channels are supported?",
    answer:
      "Clockee supports WhatsApp Business, Telegram, Instagram DMs, and Facebook Messenger. All conversations are managed from a single unified inbox.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Absolutely. We use AES-256-GCM encryption, OAuth 2.1 with PKCE, and every service has its own isolated database. Security events are monitored with risk scoring.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Yes, you can cancel your subscription at any time. There are no long-term contracts or cancellation fees.",
  },
];

export const FAQContainer = () => {
  return (
    <section id="faq" className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
            Frequently asked questions
          </h2>
        </div>

        <Accordion type="multiple">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`}>
              <AccordionTrigger className="text-sm font-medium text-foreground">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};
