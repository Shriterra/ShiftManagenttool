import { Heart } from 'lucide-react';

export const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative z-10 mt-auto border-t border-white/10 bg-slate-900/50 backdrop-blur-sm">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Copyright */}
          <div className="text-gray-400 text-sm">
            © {currentYear} Shift Management Tool. All rights reserved.
          </div>

          {/* Made for IBM */}
          <div className="flex items-center gap-3 text-gray-400 text-sm">
            <span>Made with</span>
            <Heart size={16} className="text-pink-500 fill-pink-500" />
            <span>for IBM professionals</span>
          </div>

          {/* IBM Logo */}
          <div className="flex items-center gap-4">
            <svg
              width="56"
              height="24"
              viewBox="0 0 56 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="text-blue-400"
            >
              <path
                d="M0 0h8v2H0V0zm0 4h8v2H0V4zm0 4h8v2H0V8zm0 4h8v2H0v-2zm0 4h8v2H0v-2zm0 4h8v2H0v-2zM12 0h8v2h-8V0zm0 4h8v2h-8V4zm0 4h8v2h-8V8zm0 4h8v2h-8v-2zm0 4h8v2h-8v-2zm0 4h8v2h-8v-2zM24 0h8v6h-8V0zm0 8h8v2h-8V8zm0 4h8v6h-8v-6zm0 8h8v2h-8v-2zM36 0h8v2h-8V0zm0 4h8v2h-8V4zm0 4h8v2h-8V8zm0 4h8v2h-8v-2zm0 4h8v2h-8v-2zm0 4h8v2h-8v-2zM48 0h8v6h-8V0zm0 8h8v2h-8V8zm0 4h8v6h-8v-6zm0 8h8v2h-8v-2z"
                fill="currentColor"
              />
            </svg>
          </div>
        </div>
      </div>
    </footer>
  );
};

// Made with Bob
