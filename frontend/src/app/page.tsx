import Image from "next/image";
import Link from "next/link";

import { WorkflowPreview } from "@/components/landing/workflow-preview";
import { ProductPreview } from "@/components/landing/product-preview";
import { PublicFrame } from "@/components/public-frame";
import { VideoHero } from "@/components/landing/video-hero";

const questions = [
  [
    "Is this live moderation?",
    "No. This is an interactive product preview. Results, severities, users and analytics are clearly labelled samples.",
  ],
  [
    "What can I try?",
    "Explore text and image submission screens, inspect sample results, compare a rewrite, and make temporary human review decisions.",
  ],
  [
    "Are my files uploaded?",
    "No. Image previews are prepared locally in your browser. Custom text and selected images are not sent to an AI service.",
  ],
  [
    "Can I sign in or create an account?",
    "Registration and sign-in create real authenticated sessions for the live workspace. Public sample pages use separate demonstration data. Password-reset email delivery is not available.",
  ],
  [
    "Does accepting a rewrite publish it?",
    "No. Accepting a sample suggestion records your choice in the preview only. It does not approve or publish the content.",
  ],
  [
    "Do preview changes persist?",
    "Workspace changes last until refresh or reset. Your selected appearance and sidebar preference are saved locally.",
  ],
];

export default function Home() {
  return (
    <PublicFrame>
      <VideoHero>
        <div className="hero-copy reveal">
          <h1>
            Review content.
            <br />
            Keep context.
          </h1>
          <p>
            An interactive preview for text and image moderation, safer
            alternatives, and the people making the final call.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/dashboard">
              Explore preview
            </Link>
            <Link className="button button-secondary" href="#workflow">
              See the workflow
            </Link>
          </div>
          <p className="hero-caption">
            Sample data. No live AI or authentication.
          </p>
        </div>
      </VideoHero>
      <section id="workflow" className="landing-section">
        <WorkflowPreview />
      </section>
      <section className="landing-section" id="capabilities">
        <div className="capabilities-intro">
          <div>
            <h2>Every decision has a story.</h2>
            <p className="muted">
              Keep the submission, the evidence, and the next action in the same
              place.
            </p>
          </div>
          <ProductPreview />
        </div>
        <div className="product-grid">
          <article className="product-card glass">
            <Image
              className="product-shot"
              src="/preview/screens/text.jpg"
              alt="SafeGuard sample text preparation workspace"
              width={1440}
              height={900}
              sizes="(max-width: 900px) 90vw, 30vw"
            />
            <h3>Start with the original</h3>
            <p>
              Prepare text or an image, keep its context, and explore clearly
              labelled sample outcomes.
            </p>
            <Link className="text-link" href="/moderation/text">
              Try text moderation
            </Link>
          </article>
          <article className="product-card glass">
            <Image
              className="product-shot"
              src="/preview/screens/rewrite.jpg"
              alt="Original sample and calmer alternative side by side"
              width={1440}
              height={900}
              sizes="(max-width: 900px) 90vw, 30vw"
            />
            <h3>Compare with care</h3>
            <p>
              Read a sample alternative alongside its original and severity
              indicators. Acceptance is separate from approval.
            </p>
            <Link className="text-link" href="/submissions/SG-1002/rewrite">
              Compare a sample rewrite
            </Link>
          </article>
          <article className="product-card glass">
            <Image
              className="product-shot"
              src="/preview/screens/review.jpg"
              alt="Sample review queue with contextual human decisions"
              width={1440}
              height={900}
              sizes="(max-width: 900px) 90vw, 30vw"
            />
            <h3>Make room for judgment</h3>
            <p>
              Inspect a sample review queue and see temporary decisions
              reflected throughout the workspace.
            </p>
            <Link className="text-link" href="/review-queue">
              Open the review queue
            </Link>
          </article>
        </div>
      </section>
      <section className="landing-section" id="questions">
        <div className="section-heading">
          <h2>A few things to know.</h2>
          <p className="muted">Clear boundaries make a useful preview.</p>
        </div>
        <div className="faq-list">
          {questions.map(([question, answer]) => (
            <details className="glass" key={question} name="preview-faq">
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="landing-section">
        <div className="landing-cta glass">
          <div>
            <h2>Take a closer look.</h2>
            <p className="muted">
              Explore the sample workspace at your own pace.
            </p>
          </div>
          <Link className="button button-primary" href="/dashboard">
            Explore preview
          </Link>
        </div>
      </section>
      <noscript>
        <p className="notice">
          Enable JavaScript to explore the interactive sample workspace. The
          information and service status links remain available.
        </p>
      </noscript>
    </PublicFrame>
  );
}
