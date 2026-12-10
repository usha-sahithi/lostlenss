import { Link } from 'react-router-dom';
import { Reveal } from '../components/ui';
import { Search, ScanFace, BrainCircuit, Handshake } from 'lucide-react';

const steps = [
  {
    icon: Search,
    title: '1. Report a lost or found item',
    body: 'Create a free account and submit a report in under two minutes. Add photos, colours, brands, locations and anything that makes the item unmistakably yours (or a finder\u2019s private observations).',
  },
  {
    icon: ScanFace,
    title: '2. Analyse descriptions and images',
    body: 'The Report Analysis Agent examines each submission, extracts structured characteristics and prepares the report for matching. When Google Gemini is configured this includes image understanding; otherwise a transparent rule-based analyser is used and labelled as such.',
  },
  {
    icon: BrainCircuit,
    title: '3. Discover potential matches',
    body: 'The Match Detection Agent compares every lost report against found reports. Scores combine image similarity (35%), description similarity (30%), location similarity (20%) and time similarity (15%) — and every match comes with a full, readable explanation.',
  },
  {
    icon: Handshake,
    title: '4. Verify ownership and recover',
    body: 'The claimant answers a private verification challenge drawn from the finder\u2019s confidential observations. Only after a consistent assessment and human approval does the Recovery Coordination Agent arrange the handover.',
  },
];

export default function HowItWorks() {
  return (
    <div>
      <section className="bg-gradient-to-b from-ice to-white py-16 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <span className="chip bg-white text-deep shadow-soft">How It Works</span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-navy sm:text-5xl">
            Four steps between loss and reunion
          </h1>
          <p className="mt-4 text-ink/70">
            LOSTLENS runs a transparent pipeline of five specialised agents, with a human decision at
            every point that matters.
          </p>
        </div>
      </section>
      <section className="section-pad">
        <div className="mx-auto max-w-3xl space-y-6">
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <div className="card flex gap-5 p-6 transition hover:shadow-cardHover sm:p-8">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ice text-primary">
                  <s.icon className="h-6 w-6" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-navy">{s.title}</h2>
                  <p className="mt-2 leading-relaxed text-ink/70">{s.body}</p>
                </div>
              </div>
            </Reveal>
          ))}
          <Reveal>
            <div className="rounded-2xl border border-primary/20 bg-ice/60 p-6 text-sm leading-relaxed text-deep">
              <strong className="font-bold">A note on confidence:</strong> a match score expresses
              similarity between reports — it is never, by itself, proof of ownership. The
              verification step and human review exist exactly for that reason.
            </div>
          </Reveal>
          <div className="flex justify-center gap-3 pb-8">
            <Link to="/dashboard/report-lost" className="btn-primary">Report a Lost Item</Link>
            <Link to="/explore" className="btn-secondary">Explore Items</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
