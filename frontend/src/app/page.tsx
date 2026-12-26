import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CheckCheck,
  Fingerprint,
  Layers3,
  ListChecks,
  Plus,
} from "lucide-react";
import { VideoHero } from "@/components/landing/video-hero";
import { PublicFrame } from "@/components/public-frame";
import styles from "./home.module.css";

const actions = [
  {
    title: "Text moderation",
    href: "/live/moderation/text",
    image: "/workspace-images/text-pencil.webp",
    copy: "Submit text with its language and surrounding context. See which categories were flagged and how the policy reached its decision.",
  },
  {
    title: "Image moderation",
    href: "/live/moderation/image",
    image: "/workspace-images/image-loupe.webp",
    copy: "Upload a PNG or JPEG for analysis. Authorized reviewers can inspect the original image alongside its category scores.",
  },
  {
    title: "Submission history",
    href: "/live/history",
    image: "/workspace-images/history-archive.webp",
    copy: "Reopen a submission to see its original evidence, any rewrite you accepted, and the decisions made during review.",
  },
];

const reviewDetails = [
  {
    title: "What triggers a review?",
    copy: "Policy thresholds and custom phrase rules determine whether a submission is approved, blocked, or queued for review. Sinhala, Tamil, and uncertain or mixed-language submissions need a human assessment.",
  },
  {
    title: "What can a reviewer do?",
    copy: "A moderator can approve or reject a submission, request a second review, or escalate it to an administrator. The decision and its supporting comments stay with the original evidence.",
  },
  {
    title: "Who can see the records?",
    copy: "Members can open their own submissions. Moderators have access to the review queue. Administrators manage roles and policies and can inspect organization-wide trends and audit logs.",
  },
];

export default function Home() {
  return (
    <PublicFrame>
      <div className={styles.home}>
        <VideoHero>
          <div className={`hero-copy ${styles.intro}`}>
            <span className={styles.kicker}>Text &amp; image moderation</span>
            <h1>
              <span>
                <b>Review content.</b>
              </span>
              <span>
                <b>Keep context.</b>
              </span>
            </h1>
            <p>
              See what Azure flagged, why your policy acted, and where human
              judgment is needed.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/live">
                Open workspace <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link className="button button-secondary" href="/register">
                Create an account
              </Link>
            </div>
          </div>
        </VideoHero>
        <nav className={styles.index} aria-label="On this page">
          <div>
            <a href="#workflow">
              Moderation <ArrowDown />
            </a>
            <a href="#evidence">
              Safety evidence <ArrowDown />
            </a>
            <a href="#review">
              Human review <ArrowDown />
            </a>
          </div>
        </nav>
        <section id="workflow" className={styles.section}>
          <div className={styles.heading}>
            <h2>Inside the workspace</h2>
            <p>
              Start with a submission or pick up a previous decision. Each
              record keeps the original content and its moderation history
              together.
            </p>
          </div>
          <div className={styles.actions}>
            {actions.map(({ title, href, copy, image }) => (
              <Link href={href} className={styles.action} key={href}>
                <div className={styles.actionPhoto}>
                  <Image
                    src={image}
                    alt=""
                    width={1024}
                    height={512}
                    sizes="(max-width: 760px) 100vw, (max-width: 1264px) 33vw, 400px"
                  />
                </div>
                <h3>
                  {title}
                  <ArrowUpRight size={19} aria-hidden="true" />
                </h3>
                <p>{copy}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="evidence" className={styles.evidence}>
          <div className={styles.spread}>
            <div className={styles.leaf}>
              <Layers3 size={26} aria-hidden="true" />
              <h2>
                How a decision
                <br />
                takes shape
              </h2>
              <p>
                Azure AI Content Safety scores four categories: hate, violence,
                self-harm, and sexual content. SafeGuard applies your active
                policy to those scores.
              </p>
              <p>
                For eligible text, you can request a rewrite. It passes a
                separate safety check before you see it. You decide whether to
                accept it.
              </p>
            </div>
            <ol
              className={styles.layers}
              aria-label="Evidence kept with a decision"
            >
              <li>
                <Fingerprint />
                <div>
                  <strong>Original submission</strong>
                  <span>Content, language, and context</span>
                </div>
              </li>
              <li>
                <ListChecks />
                <div>
                  <strong>Safety assessment</strong>
                  <span>Category scores and policy version</span>
                </div>
              </li>
              <li>
                <CheckCheck />
                <div>
                  <strong>Decision history</strong>
                  <span>Moderation outcome and reviewer actions</span>
                </div>
              </li>
            </ol>
          </div>
        </section>
        <section id="review" className={`${styles.section} ${styles.review}`}>
          <div>
            <h2>Human review</h2>
            <p>
              Flagged content goes to a prioritized queue so staff can examine
              the evidence and record a decision.
            </p>
          </div>
          <div className={styles.disclosures}>
            {reviewDetails.map(({ title, copy }, index) => (
              <details key={title} name="review-details" open={index === 0}>
                <summary>
                  {title}
                  <Plus size={20} aria-hidden="true" />
                </summary>
                <p>{copy}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </PublicFrame>
  );
}
