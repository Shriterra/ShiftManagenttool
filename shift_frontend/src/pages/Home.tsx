import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarIcon,
  UserGroupIcon,
  ClipboardDocumentListIcon,
  ChartBarIcon,
  ShieldCheckIcon,
  RocketLaunchIcon,
} from '@heroicons/react/24/outline';

export function Home() {
  const features = [
    {
      title: 'Dashboard',
      description: 'View AI-driven insights and shift optimization analytics',
      icon: ChartBarIcon,
      link: '/dashboard',
      color: 'from-blue-500 to-cyan-500',
    },
    {
      title: 'Employee Management',
      description: 'Add, edit, and manage employee information and availability',
      icon: UserGroupIcon,
      link: '/employees',
      color: 'from-purple-500 to-pink-500',
    },
    {
      title: 'Shift Roster',
      description: 'Create, assign, and manage shifts with AI-powered suggestions',
      icon: CalendarIcon,
      link: '/shifts',
      color: 'from-green-500 to-emerald-500',
    },
    {
      title: 'Leave Management',
      description: 'Handle leave requests, approvals, and track employee absences',
      icon: ClipboardDocumentListIcon,
      link: '/leaves',
      color: 'from-orange-500 to-red-500',
    },
    {
      title: 'Security & Compliance',
      description: 'DASC-aligned audit trail, data classification controls, and compliance checklist',
      icon: ShieldCheckIcon,
      link: '/security',
      color: 'from-cyan-500 to-teal-500',
    },
    {
      title: 'IBM Bob Accelerator',
      description: 'Reusable Bob prompts, MCP tool catalog, and 5-step adoption guide for consulting teams',
      icon: RocketLaunchIcon,
      link: '/accelerator',
      color: 'from-indigo-500 to-purple-500',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center"
          >
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-6">
              Shift Management
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                {' '}Tool
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 mb-12 max-w-3xl mx-auto">
              Intelligent scheduling powered by{' '}
              <span className="text-blue-400 font-semibold">IBM watsonx.ai Granite</span>,
              managed via{' '}
              <span className="text-purple-400 font-semibold">IBM Bob MCP tools</span>,
              and deployable as an{' '}
              <span className="text-cyan-400 font-semibold">IBM watsonx Orchestrate skill</span>
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                to="/dashboard"
                className="px-8 py-4 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-all transform hover:scale-105 shadow-lg"
              >
                View Dashboard
              </Link>
              <Link
                to="/shifts"
                className="px-8 py-4 bg-slate-700 text-white rounded-lg font-semibold hover:bg-slate-600 transition-all border border-slate-600"
              >
                Manage Shifts
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <Link to={feature.link}>
                <div className="group relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border border-white/10 hover:border-purple-500/50 transition-all hover:bg-white/10">
                  <div className={`absolute inset-0 bg-gradient-to-r ${feature.color} opacity-0 group-hover:opacity-10 rounded-2xl transition-opacity`} />
                  <div className="relative">
                    <div className={`w-16 h-16 bg-gradient-to-r ${feature.color} rounded-xl flex items-center justify-center mb-6`}>
                      <feature.icon className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-3">
                      {feature.title}
                    </h3>
                    <p className="text-gray-300 text-lg">
                      {feature.description}
                    </p>
                    <div className="mt-6 flex items-center text-blue-400 group-hover:text-blue-300">
                      <span className="font-semibold">Get Started</span>
                      <svg
                        className="w-5 h-5 ml-2 transform group-hover:translate-x-2 transition-transform"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>

      {/* AI Features Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 backdrop-blur-sm rounded-2xl p-12 border border-white/10"
        >
          <h2 className="text-3xl font-bold text-white mb-8 text-center">
            AI-Powered Features
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="text-4xl mb-4">🤖</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              IBM watsonx.ai Granite
            </h3>
            <p className="text-gray-400">
              <code className="text-blue-400 text-sm">ibm/granite-13b-instruct-v2</code> generates live natural-language schedule briefings from real shift coverage data
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">🔧</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              IBM Bob MCP Tools
            </h3>
            <p className="text-gray-400">
              6 MCP tools at <code className="text-purple-400 text-sm">/mcp/sse</code> — Bob auto-discovers and calls them to manage rosters autonomously in natural language
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">🎙️</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              IBM watsonx Orchestrate
            </h3>
            <p className="text-gray-400">
              OpenAPI skill spec (<code className="text-cyan-400 text-sm">openapi_skill.json</code>) deploys all 12 operations as a first-class ICA skill — no code required
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">📊</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              Conflict Detection &amp; Workload
            </h3>
            <p className="text-gray-400">
              Automatic detection of overlapping shifts, leave conflicts, overwork, and S5→S1 rest violations
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">🛡️</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              DASC-Aligned Security
            </h3>
            <p className="text-gray-400">
              Immutable audit trail, data classification labels, and security controls checklist
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl mb-4">🚀</div>
            <h3 className="text-xl font-semibold text-white mb-2">
              Consulting Accelerator
            </h3>
            <p className="text-gray-400">
              Ready-to-use Bob prompts and a 5-step adoption guide so any team can deploy this in under an hour
            </p>
          </div>
        </div>
        </motion.div>
      </div>
    </div>
  );
}

// Made with Bob
