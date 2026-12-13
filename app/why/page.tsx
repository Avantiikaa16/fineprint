import type { Metadata } from "next";
import summary from "@/lib/summary.json";
import { BASE, REPO, SPEEDRUN } from "@/lib/site.ts";
import { n } from "@/lib/words.ts";

export const metadata: Metadata = { title: "Why I built it", description: "The job search behind Fineprint, what I learned from reading every post on the Speedrun board, and what I’d do next." };

export default function Why() {
  const { total, said, speedrun, examples, experienceCheck: check } = summary;
  const visa = examples.visa, left = visa.open + visa.byFinePrint;
  const pct = (a: number, b: number) => `${Math.round((100 * a) / b)}%`;
  return (
    <article className="why">
      <h1>The answer was in paragraph nine.</h1>
      <div className="col">
        <p>
          I finished my master’s in computer science at SMU and started looking for engineering jobs. I used LinkedIn, Jobright, referrals, career pages, all of it. The routine went like this: a site tells me I’m
          a strong match, I rework my résumé, and then I find the one line near the bottom that settles it. It wants a clearance. It won’t sponsor. It wants five more years than the title suggests.
        </p>
        <p>The match score never mentioned that line. I wanted something that reads that line first.</p>

        <h2>What the posts say</h2>
        <p>
          Speedrun publishes its whole board through an open API, so I wrote a reader for it and ran all {n(total)} descriptions through. The board can already filter by field, place, level, experience and pay. It can’t filter by what’s
          only in the text, and that text decides a lot.
        </p>
        <p>
          Take a new-grad engineer who needs a visa sponsor. The board’s filters get them from {n(total)} roles to {n(left)}. Another {n(visa.byFinePrint)} of those, {pct(visa.byFinePrint, left)}, rule them out in a sentence
          they’d only find by opening each post. Most of those sentences are about clearances, citizenship or sponsorship.
        </p>
        <p>The bigger surprise was how much goes unsaid:</p>
        <table>
          <thead><tr><th scope="col">Posts that mention</th><th scope="col">Whole board</th><th scope="col">Speedrun companies</th></tr></thead>
          <tbody>
            <tr><th scope="row">Visa sponsorship, either way</th><td>{pct(said.sponsorship, total)}</td><td>{speedrun.sponsorship} of {speedrun.total}</td></tr>
            <tr><th scope="row">Pay</th><td>{pct(said.pay, total)}</td><td>{speedrun.pay} of {speedrun.total}</td></tr>
            <tr><th scope="row">Office days, or that it’s remote</th><td>{pct(said.office, total)}</td><td>{speedrun.office} of {speedrun.total}</td></tr>
          </tbody>
        </table>
        <p>
          That’s why silence is its own answer here. Fineprint never treats “didn’t say” as yes or no. It shows you the gap and gives you the question to send.
        </p>
        <p>
          Speedrun’s own <a href={`${SPEEDRUN}/jobs/x-5c268fc2`}>Product Engineer post</a> is a good example. When I read it in December 2026, it said the application form asks whether you’d need visa sponsorship,
          but not whether the role offers it. It didn’t mention pay either. Two short lines would answer both.
        </p>

        <h2>Why this, and not a better match score</h2>
        <p>
          My first idea was a matching product: connect what I’ve built to what a startup needs. I still like it, but Jack &amp; Jill, Juicebox and Paraform already work on who fits. Tsenta and career-ops help
          people apply to more places. In <a href={`${SPEEDRUN}/survey/results`}>Speedrun’s own talent survey</a>, 73% of job seekers heard back from a human on fewer than one in ten applications. I didn’t want to
          add to that pile.
        </p>
        <p>Hiring.cafe comes closest, since it pulls details like sponsorship out of posts and filters on them. What I think is missing is the evidence. A filter makes a job disappear. Fineprint shows you the sentence, so you can disagree with it.</p>

        <h2>Decisions I’d defend</h2>
        <ul>
          <li><strong>No résumé and no account.</strong> Work authorization is sensitive. Your answers stay in your browser, and the site has no server to send them to.</li>
          <li><strong>Rules instead of a language model.</strong> Every reading has to be a sentence the employer wrote. Rules make that certain, cost nothing to run on {n(total)} posts, and can be tested. When they meet phrasing they don’t know, they’re built to say “doesn’t say” instead of guessing.</li>
          <li><strong>Posts stay on Speedrun.</strong> I keep short quotes and links. The full text loads live from Speedrun’s API when you open a role, and it’s read again on the spot in case it changed.</li>
          <li><strong>“Maybe” is never a no.</strong> Many aerospace posts accept people who can get an export licence. Those roles stay open and say “ask first”.</li>
          <li><strong>Things I left out:</strong> auto-apply, a fit score, saved searches, email alerts and a chatbot.</li>
        </ul>

        <h2>Where it’s wrong</h2>
        <p>
          I built this with Claude Code, and had Claude score a random sample of 150 readings against the posts: 141 were right, including 58 of 60 on work authorization. <a href={`${REPO}/blob/main/docs/audit.md`}>The sample and the misses are public.</a> As a second check, Speedrun
          labels experience on its own, and where we both found a number we agree {pct(check.agree, check.compared)} of the time.
        </p>
        <p>
          The board is read once a day, so a role can close in between. The work authorization choices are simplified and only cover the US. And a post can be wrong about itself: a company that says nothing about visas may
          sponsor happily.
        </p>

        <h2>Something you could fix this week</h2>
        <p>
          While checking pay, I found {n(said.payOnlyInText)} roles where the board says “Not posted” but the description gives a figure. <a href={`${SPEEDRUN}/jobs/x-39bf1c2b`}>This Anduril role</a> listed $191,000 to
          $254,000 in its text when I looked. Those roles drop out of every pay filter. Counting them takes the share of posts with pay from {pct(said.pay - said.payOnlyInText, total)} to {pct(said.pay, total)}.
        </p>

        <h2>How Speedrun could use it</h2>
        <ul>
          <li><strong>On the board:</strong> the API already returns labels for experience, level and workplace. Work authorization could be one more, with the quote attached, and then one more filter.</li>
          <li><strong>With founders:</strong> <a href={`${BASE}/check/`}>the post checker</a> could run when a portfolio company publishes a role, and ask for the missing line before candidates have to.</li>
          <li><strong>In the network:</strong> someone who sees their real number is in a good moment to hear “join once and we’ll ask for you.” The share button carries only the number, so it’s easy to pass around a group of classmates.</li>
        </ul>

        <h2>What I’d test first</h2>
        <p>
          I’d ask ten job seekers to bring the last ten roles they applied to, and count how many Fineprint would have ruled out and whether they agree. If it’s fewer than one in ten, the problem is smaller than I think. If they
          disagree with the readings, the rules need work before anything else does.
        </p>
        <p>
          After that, the number I’d watch is replies from a human per application. Page views and time on site could go up while the job search stays just as bad. The assumption I’m least sure of is that founders will answer the
          sponsorship question in writing.
        </p>
        <p>Avantika Chapegadikar</p>
      </div>
    </article>
  );
}
