import type { Metadata } from "next";
import { alternatesFor } from "@/app/lib/site";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description:
    "Capital Notions is an independent research platform covering equities, investing topics and market news.",
  alternates: alternatesFor("/about"),
};

type Member = {
  name: string;
  role: string;
  bio: string;
  photo?: string; // file in /public/team; initials show until there is one
};

/*
 * To add someone: add a line to the right group below and put their photo
 * in /public/team. Portrait photos work best (they're cropped to 4:5).
 */
const TEAM: { group: string; members: Member[] }[] = [
  {
    group: "Team",
    members: [
      {
        name: "Nolan Kushnir",
        role: "Founder & Head of Investment Research",
        bio: "Nolan leads all Equity Research, Financial Modelling, Valuations and Risk Analyses.",
        photo: "nolan-kushnir.jpeg",
      },
      {
        name: "Gavin Mathis",
        role: "Research Analyst Lead",
        bio: "Gavin leads our analysts in Equity Research, Valuations and Market Commentary.",
        photo: "gavin-mathis.jpeg",
      },
      {
        name: "Dhruv Sapra",
        role: "Technology & Engineering Lead",
        bio: "Dhruv leads the technology behind the Agent Desk, our in-house equity research tool.",
        photo: "dhruv-sapra.jpeg",
      },
      {
        name: "Alexia Dumouchel",
        role: "Equity Research Analyst",
        bio: "Alexia is an Equity Analyst who contributes to our reports and company analysis.",
        photo: "alexia-headshot.jpeg",
      },
      {
        name: "Ethan Attard",
        role: "Equity Research Analyst",
        bio: "Ethan is an Equity Analyst who contributes to our reports and company analysis.",
        photo: "ethan-attard.jpeg",
      },
      {
        name: "Kavish Ghelani",
        role: "Equity Research Analyst",
        bio: "Kavish is an Equity Analyst who contributes to our reports and company analysis.",
        photo: "kavish-ghelani.jpeg",
      },
    ],
  },
];

const FOCUS = [
  {
    title: "Equity Research",
    text: "Formal initiation reports with a rating, price target and full model.",
  },
  {
    title: "Valuation",
    text: "DCF, rNPV and comparables work, with the assumptions laid out.",
  },
  {
    title: "Market Commentary",
    text: "Timely takes on news, macro and the companies we follow.",
  },
];

export default function AboutPage() {
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">About</p>
        <h1 className="page-title">About Capital Notions</h1>
        <p className="page-intro">
          Capital Notions was founded in January 2025 by Nolan Kushnir as a
          finance-themed blog. Since then, it has grown into an independent,
          formal research platform supported by writers and analysts focusing
          on equities, investing topics and market news.
        </p>
      </header>

      <section className="about-focus" aria-label="What we do">
        {FOCUS.map((f) => (
          <div key={f.title} className="principle">
            <h2 className="principle__title">{f.title}</h2>
            <p className="principle__text">{f.text}</p>
          </div>
        ))}
      </section>

      <section className="home-section" aria-labelledby="team-heading">
        <h2 id="team-heading" className="about-team-title">
          Our Team
        </h2>

        {TEAM.map(({ group, members }) => (
          <div key={group} className="team-group">
            {/* Group labels only appear once there's more than one group */}
            {TEAM.length > 1 && (
              <div className="section-head">
                <h3 className="section-head__title">{group}</h3>
              </div>
            )}
            <ul className="team-grid">
              {members.map((m, i) => (
                <li key={m.name} className="member">
                  <div className="member__photo">
                    {m.photo ? (
                      <Image
                        src={`/team/${m.photo}`}
                        alt={`Portrait of ${m.name}`}
                        fill
                        sizes="(max-width: 680px) 50vw, (max-width: 960px) 50vw, 344px"
                        priority={group === "Team" && i < 3}
                      />
                    ) : (
                      <span className="member__initials" aria-hidden="true">
                        {m.name
                          .split(" ")
                          .map((part) => part[0])
                          .join("")}
                      </span>
                    )}
                  </div>
                  <h4 className="member__name">{m.name}</h4>
                  <p className="member__role">{m.role}</p>
                  <p className="member__bio">{m.bio}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="home-subscribe about-contact" aria-labelledby="contact-heading">
        <div>
          <h2 id="contact-heading" className="home-subscribe__title">
            Get in touch
          </h2>
          <p className="home-subscribe__text">
            Questions about our research, or interested in joining the team?
            We&apos;d like to hear from you.
          </p>
        </div>
        <div className="about-contact__actions">
          <a href="mailto:nolansnotions@gmail.com" className="button">
            Email us
          </a>
          <Link href="/subscribe" className="button button--ghost">
            Subscribe
          </Link>
        </div>
      </section>
    </main>
  );
}
