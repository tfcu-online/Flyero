import { useEffect, useState } from "react";
import { Plane } from "lucide-react";
import { DEFAULT_SITE, fetchSiteSettings, type SiteSettings } from "@/lib/site";
import ScrollToggle from "@/components/ScrollToggle";
import { SupportLauncher } from "@/components/SupportLauncher";

type Section = { heading: string; body: string[] };
type Policy = { slug: string; title: string; short: string; updated: string; intro: string; sections: Section[] };

export const policies: Policy[] = [
  {
    slug: "privacy",
    short: "Privacy",
    title: "Privacy Policy",
    updated: "31 December 2026",
    intro:
      "This policy explains what Flyero collects when you search, book or check in, why we hold it, and the choices you have. It applies to the Flyero website and to every document we issue.",
    sections: [
      {
        heading: "Information we collect",
        body: [
          "Account details you provide when you register: name, email address and password. Passwords are stored only as salted hashes and are never visible to Flyero staff.",
          "Booking details: passenger name, gender, email, phone number, travel date, seat selection, baggage and add-on choices, and the payment method you select.",
          "Technical data: browser type, device type, approximate region, and pages visited. This is used to keep the service available and to detect abuse.",
        ],
      },
      {
        heading: "How we use your information",
        body: [
          "To create and hold your booking, issue your e-ticket and boarding pass, and show your itinerary when a ticket is scanned for verification.",
          "To contact you about your booking, including schedule changes, payment confirmation and check-in reminders.",
          "To produce aggregated reporting on routes and demand. Aggregated figures never identify an individual traveller.",
        ],
      },
      {
        heading: "Legal basis",
        body: [
          "We process booking data because it is necessary to perform the contract you enter into when you book. We process technical and security data on the basis of our legitimate interest in keeping the service safe and available. Where we send marketing messages, we rely on your consent and you may withdraw it at any time.",
        ],
      },
      {
        heading: "Who can see your booking",
        body: [
          "You can see your own bookings once signed in. Flyero administrators can see bookings in order to issue documents, correct details and confirm payments.",
          "Anyone who holds a ticket reference can use the verification page to confirm that the ticket is authentic and to view its itinerary. The verification page deliberately shows only the details printed on the ticket and never shows contact details or payment instruments.",
        ],
      },
      {
        heading: "Retention",
        body: [
          "Booking records are retained for seven years to meet accounting and dispute obligations. Account records are retained while the account is open and for twelve months afterwards. You may ask us to delete an account at any time; records we are legally required to keep will be retained for the statutory period only.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You may request a copy of your data, ask us to correct inaccurate details, ask us to delete data we no longer need, or object to processing based on legitimate interest. Write to {email} and we will respond within thirty days.",
        ],
      },
      {
        heading: "Cookies",
        body: [
          "We use a small number of essential cookies to keep you signed in and to protect forms against cross-site request forgery. We do not sell data to advertising networks. See the Cookie Policy for the full list.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    short: "Terms",
    title: "Terms of Service",
    updated: "31 December 2026",
    intro:
      "These terms govern your use of the Flyero website and any ticket we issue. By searching, booking or travelling you accept them.",
    sections: [
      {
        heading: "The service",
        body: [
          "Flyero is a simulated flight booking platform. Inventory shown on this site is generated for demonstration and operational testing unless an administrator has published a route from the operations centre.",
          "We may change, suspend or withdraw any part of the service, including routes and fares, without notice. We do not guarantee that any particular route remains available.",
        ],
      },
      {
        heading: "Bookings and confirmation",
        body: [
          "A booking is created when you submit the checkout form. It becomes confirmed only after payment has been confirmed by a Flyero administrator.",
          "Your e-ticket, boarding pass and receipt are issued after confirmation. Documents issued before confirmation are provisional and may be withdrawn.",
        ],
      },
      {
        heading: "Your responsibilities",
        body: [
          "You must give accurate passenger details, including the spelling of names as they appear on the travel document. Corrections after issue may be chargeable.",
          "You are responsible for holding valid passports, visas and health documents, and for arriving at the airport in time for check-in.",
        ],
      },
      {
        heading: "Acceptable use",
        body: [
          "You must not attempt to gain unauthorised access to administrative areas, interfere with the service, scrape inventory at volume, or use the service to submit false information.",
          "We may suspend an account that we reasonably believe is being used to commit fraud or to abuse the platform.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "To the extent permitted by law, Flyero is not liable for indirect or consequential loss, including missed connections, loss of earnings or disappointment, arising from the use of this service.",
          "Nothing in these terms limits liability for death or personal injury caused by negligence, or for fraud.",
        ],
      },
      {
        heading: "Governing law",
        body: [
          "These terms are governed by the laws of the jurisdiction in which Flyero is established. Disputes will be heard by the courts of that jurisdiction.",
        ],
      },
    ],
  },
  {
    slug: "refunds",
    short: "Refunds",
    title: "Refund and Cancellation Policy",
    updated: "31 December 2026",
    intro:
      "How cancellation, changes and refunds work once a booking has been confirmed and paid.",
    sections: [
      {
        heading: "Before confirmation",
        body: [
          "A booking that has not yet been confirmed by an administrator can be cancelled at no cost. Any authorisation placed on your payment method is released by your bank, usually within five working days.",
        ],
      },
      {
        heading: "After confirmation",
        body: [
          "Cancellations made more than 72 hours before departure are refunded less any service fee shown at checkout. Cancellations within 72 hours of departure are refundable only where the fare rules for the cabin allow it.",
          "Taxes and government charges are refundable where they have not already been remitted to an authority.",
        ],
      },
      {
        heading: "Changes",
        body: [
          "Date and time changes are subject to fare difference and an administration fee. Name changes are not permitted on issued tickets; the ticket must be cancelled and rebooked.",
        ],
      },
      {
        heading: "Refund timing",
        body: [
          "Approved refunds are returned to the original payment method. Card refunds typically clear within five to ten working days; bank transfers may take longer.",
        ],
      },
      {
        heading: "Operational disruption",
        body: [
          "Where a flight is cancelled or delayed beyond four hours for operational reasons, you may choose a rebooking at no additional cost or a full refund of the fare.",
        ],
      },
    ],
  },
  {
    slug: "cookies",
    short: "Cookies",
    title: "Cookie Policy",
    updated: "31 December 2026",
    intro:
      "Flyero keeps cookie use to the minimum needed to run a secure booking flow.",
    sections: [
      {
        heading: "Essential cookies",
        body: [
          "Session cookies keep you signed in and are cleared when you sign out or close the browser. Security cookies protect checkout forms against cross-site request forgery.",
        ],
      },
      {
        heading: "Preference storage",
        body: [
          "Your chosen currency and your dismissed notices are stored in your browser's local storage. They never leave your device and you can clear them from your browser settings at any time.",
        ],
      },
      {
        heading: "No advertising cookies",
        body: [
          "We do not set advertising or cross-site tracking cookies, and we do not sell data to data brokers.",
        ],
      },
    ],
  },
  {
    slug: "baggage",
    short: "Baggage",
    title: "Baggage Policy",
    updated: "31 December 2026",
    intro:
      "Allowances, charges and restrictions for cabin and checked baggage.",
    sections: [
      {
        heading: "Cabin baggage",
        body: [
          "One cabin bag is included with every fare. It must fit within 55 x 40 x 20 centimetres and weigh no more than 7 kilograms unless the operating airline states otherwise.",
        ],
      },
      {
        heading: "Checked baggage",
        body: [
          "Checked bags can be added at checkout at 65 United States dollars per bag. Each bag must weigh no more than 23 kilograms. Additional weight is charged at the airport at the airline's rate.",
        ],
      },
      {
        heading: "Restricted items",
        body: [
          "Prohibited items, including lithium batteries not installed in equipment, flammable liquids, and sharp objects, must not be carried in cabin or checked baggage. The operating airline's dangerous goods rules apply in full.",
        ],
      },
      {
        heading: "Liability",
        body: [
          "Baggage liability is limited by the Montreal Convention and by the operating airline's conditions of carriage. We recommend travel insurance for high-value items.",
        ],
      },
    ],
  },
  {
    slug: "accessibility",
    short: "Accessibility",
    title: "Accessibility Statement",
    updated: "31 December 2026",
    intro:
      "Flyero aims to meet WCAG 2.2 at level AA across the booking flow and the documents we issue.",
    sections: [
      {
        heading: "What we have done",
        body: [
          "Pages use semantic landmarks, keyboard-reachable controls and visible focus states. Text meets contrast requirements against its background. Documents are issued as PDF and PNG so they can be zoomed and printed without loss of detail.",
        ],
      },
      {
        heading: "Known limitations",
        body: [
          "Some third-party airline logos and destination photographs lack descriptive alternative text. The booking flow relies on JavaScript and will not complete with scripting disabled.",
        ],
      },
      {
        heading: "Assistance",
        body: [
          "If you need a document in a different format, or you need help completing a booking, contact {email} and we will respond within five working days.",
        ],
      },
    ],
  },
];

export const policySlugs = policies.map((policy) => policy.slug);

export function policyFromPath(pathname: string) {
  const match = pathname.match(/\/policies\/?([a-z-]+)?/);
  const slug = match?.[1] ?? "privacy";
  return policies.find((policy) => policy.slug === slug) ?? policies[0];
}

export default function PolicyPage({ slug }: { slug?: string }) {
  const [site, setSite] = useState<SiteSettings>(DEFAULT_SITE);
  const policy = slug
    ? (policies.find((item) => item.slug === slug) ?? policies[0])
    : policyFromPath(window.location.pathname);

  useEffect(() => {
    let live = true;
    void fetchSiteSettings().then((settings) => {
      if (live) setSite(settings);
    });
    return () => {
      live = false;
    };
  }, []);

  const fill = (text: string) => text.replace(/\{email\}/g, site.support_email);

  return (
    <div className="policy-page">
      <header className="verify-topbar">
        <a className="verify-brand" href="/">
          <span className="brand-mark">
            <Plane size={22} strokeWidth={2.5} />
          </span>
          <span>
            Flyero<span className="brand-dot">.</span>
          </span>
        </a>
        <a className="verify-back" href="/">
          Back to site
        </a>
      </header>

      <div className="policy-shell">
        <nav className="policy-nav">
          {policies.map((item) => (
            <a
              key={item.slug}
              href={`/policies/${item.slug}`}
              className={item.slug === policy.slug ? "is-active" : ""}
            >
              {item.title}
            </a>
          ))}
        </nav>

        <article className="policy-body">
          <p className="policy-eyebrow">Legal</p>
          <h1>{policy.title}</h1>
          <p className="policy-updated">Last updated {policy.updated}</p>
          <p className="policy-intro">{fill(policy.intro)}</p>
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{fill(paragraph)}</p>
              ))}
            </section>
          ))}
          <p className="policy-foot">Questions about this policy? Write to {fill("{email}")}.</p>
        </article>
      </div>

      <footer className="policy-footer">
        <div className="policy-footer-inner">
          <div className="policy-footer-brand">
            <strong>
              {site.site_name}
              <span className="brand-dot">.</span>
            </strong>
            <p>{site.tagline}</p>
          </div>
          <div className="policy-footer-contact">
            <a href={`mailto:${site.support_email}`}>{site.support_email}</a>
            <a href={`tel:${site.support_phone.replace(/[^+\d]/g, "")}`}>{site.support_phone}</a>
          </div>
        </div>
        <nav className="policy-footer-legal">
          {policies.map((item) => (
            <a key={item.slug} href={`/policies/${item.slug}`}>
              {item.short}
            </a>
          ))}
        </nav>
      </footer>
      <ScrollToggle />
      <SupportLauncher />
    </div>
  );
}
