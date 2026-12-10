import { Link } from 'react-router-dom';
import { Search, HeartHandshake } from 'lucide-react';
import { Logo } from './Navbar';

export default function Footer() {
  return (
    <footer className="border-t border-soft/60 bg-softgrey">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink/70">
              An intelligent lost-and-found platform that connects lost belongings with the people
              who find them. See the match. Find what's lost.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-navy">Product</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink/70">
              <li><Link to="/explore" className="transition hover:text-primary">Explore Items</Link></li>
              <li><Link to="/dashboard/report-lost" className="transition hover:text-primary">Report Lost Item</Link></li>
              <li><Link to="/dashboard/report-found" className="transition hover:text-primary">Report Found Item</Link></li>
              <li><Link to="/how-it-works" className="transition hover:text-primary">How It Works</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-navy">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink/70">
              <li><Link to="/signin" className="transition hover:text-primary">Sign In</Link></li>
              <li><Link to="/register" className="transition hover:text-primary">Create Account</Link></li>
              <li><Link to="/about" className="transition hover:text-primary">About</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-soft/70 pt-6 text-xs text-ink/50 sm:flex-row">
          <p>© {new Date().getFullYear()} LOSTLENS. Hackathon project demo.</p>
          <p className="flex items-center gap-1.5">
            Built with <HeartHandshake className="h-3.5 w-3.5 text-primary" /> for reunions
            <Search className="ml-2 h-3.5 w-3.5 text-primary" /> powered by explainable AI matching
          </p>
        </div>
      </div>
    </footer>
  );
}
