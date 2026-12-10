import { Link } from 'react-router-dom';
import { Reveal } from '../components/ui';
import { Bot, Eye, ShieldCheck } from 'lucide-react';

const agents = [
  { name: 'Report Analysis Agent', body: 'Reads every new report, extracts structured characteristics and analyses images when Gemini is configured.' },
  { name: 'Match Detection Agent', body: 'Compares lost and found reports and produces explainable similarity scores with full breakdowns.' },
  { name: 'Ownership Verification Agent', body: 'Builds private challenges from finder observations and evaluates the claimant\u2019s answers for consistency.' },
  { name: 'Notification Agent', body: 'Keeps both parties informed of matches, verification requests and recovery updates in real time.' },
  { name: 'Recovery Coordination Agent', body: 'Tracks each case through the timeline and records the confirmed handover.' },
];

export default function About() {
  return (
    <div>
      <section className="bg-gradient-to-b from-ice to-white py-16 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <span className="chip bg-white text-deep shadow-soft">About</span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-navy sm:text-5xl">
            Technology in service of small reunions
          </h1>
          <p className="mt-4 text-ink/70">
            LOSTLENS is an individual hackathon project: an AI-powered lost-and-found platform where
            every automated decision can be explained, and every ownership decision stays human.
          </p>
        </div>
      </section>

      <section className="section-pad">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-3">
          <Reveal>
            <div className="card h-full p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Bot className="h-5 w-5" /></span>
              <h2 className="mt-4 font-bold text-navy">Five real agents</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Not decorative cards — five backend modules orchestrated by a workflow that logs every
                run, result and failure.
              </p>
              <ul className="mt-4 space-y-2">
                {agents.map((a) => (
                  <li key={a.name} className="rounded-lg bg-softgrey px-3 py-2 text-xs text-ink/80">
                    <strong className="text-navy">{a.name}</strong> — {a.body.split('.')[0]}.
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="card h-full p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Eye className="h-5 w-5" /></span>
              <h2 className="mt-4 font-bold text-navy">Explainable by default</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Every match shows its score breakdown: image similarity (35%), description similarity
                (30%), location similarity (20%) and time similarity (15%). If Gemini is not
                configured, results are computed by a deterministic rule-based engine and clearly
                labelled as such.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">
                Match confidence never proves ownership on its own — the verification workflow and
                human approval exist for that.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.16}>
            <div className="card h-full p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></span>
              <h2 className="mt-4 font-bold text-navy">Private where it counts</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Finders record identifying details — an inscription, a library card, a distinctive
                mark — that stay sealed until the claimant passes verification. The public Explore
                page never shows them.
              </p>
            </div>
          </Reveal>
        </div>
        <div className="mx-auto mt-10 max-w-6xl">
          <Reveal>
            <div className="rounded-2xl bg-gradient-to-r from-primary to-deep p-8 text-center text-white sm:p-12">
              <h2 className="text-2xl font-extrabold sm:text-3xl">Ready to try it?</h2>
              <p className="mx-auto mt-2 max-w-lg text-white/85">
                Sign in with the demo accounts shown on the sign-in page, or create your own account
                and run the full workflow.
              </p>
              <Link to="/register" className="btn mt-6 bg-white text-primary hover:bg-ice">Create an account</Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
