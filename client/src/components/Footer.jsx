import { Link } from 'react-router-dom';
import { MapPin, Code2, Mail } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-ink-200 bg-white mt-16">
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold text-ink-900">
              <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
                <MapPin className="w-5 h-5 text-white" />
              </div>
              Nyeri Community Reporter
            </Link>
            <p className="text-ink-600 text-sm mt-3 max-w-sm">
              A citizen-driven platform to report, prioritize, and track community issues
              in Nyeri Town. Powered by AI. Built for the community.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-semibold text-sm text-ink-900 mb-3">Product</h4>
            <ul className="space-y-2 text-sm text-ink-600">
              <li><Link to="/" className="hover:text-brand-600 transition-colors">Home</Link></li>
              <li><Link to="/report" className="hover:text-brand-600 transition-colors">Report Issue</Link></li>
              <li><Link to="/my-issues" className="hover:text-brand-600 transition-colors">My Reports</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-semibold text-sm text-ink-900 mb-3">Contact</h4>
            <ul className="space-y-2 text-sm text-ink-600">
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <a href="mailto:admin@nyeri.go.ke" className="hover:text-brand-600 transition-colors">
                  admin@nyeri.go.ke
                </a>
              </li>
                           <li className="flex items-center gap-2">
                <Code2 className="w-4 h-4" />
                <span>Final Year Project</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-ink-200 mt-10 pt-6 flex flex-col md:flex-row justify-between items-center gap-3">
          <p className="text-xs text-ink-500">
            © {new Date().getFullYear()} Nyeri Community Reporter. All rights reserved.
          </p>
          <p className="text-xs text-ink-500">
            Built with React, Node.js, FastAPI · AI powered by SVM + CLIP
          </p>
        </div>
      </div>
    </footer>
  );
}