import Link from "next/link";

export function WorkflowPreview() {
  return (
    <div className="case-story">
      <header>
        <p>Inside a sample review</p>
        <h2>One reply, from flag to follow-up.</h2>
        <nav aria-label="Jump to a review step">
          <a href="#case-original">Original</a>
          <a href="#case-evidence">Evidence</a>
          <a href="#case-rewrite">Rewrite</a>
          <a href="#case-review">Human review</a>
        </nav>
      </header>
      <article className="case-file" aria-label="Sample case SG-1002">
        <p>SG-1002 · Customer reply</p>
        <section className="case-entry" id="case-original">
          <h3>Original message</h3>
          <blockquote>
            “I’m so angry I could <mark>break something</mark>. Please resolve
            this.”
          </blockquote>
        </section>
        <section className="case-entry" id="case-evidence">
          <h3>Why it was flagged</h3>
          <p>
            The sample flags “break something” as low-severity violence. The
            surrounding sentence gives the reviewer context.
          </p>
        </section>
        <section className="case-entry" id="case-rewrite">
          <h3>Suggested rewrite</h3>
          <blockquote>
            “I’m very upset about this issue and would appreciate{" "}
            <mark>your help resolving it</mark>.”
          </blockquote>
        </section>
        <section className="case-entry" id="case-review">
          <h3>Human review</h3>
          <p>
            The suggestion is ready for review. A reviewer can compare it with
            the original before deciding.
          </p>
          <Link className="text-link" href="/submissions/SG-1002/rewrite">
            Compare the two versions →
          </Link>
        </section>
      </article>
    </div>
  );
}
