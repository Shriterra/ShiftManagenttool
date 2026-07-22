import { useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

// ── Reusable Bob Prompts ────────────────────────────────────────────────────

const BOB_PROMPTS = [
  {
    id: 'p1',
    category: 'Shift Scheduling',
    title: 'Auto-assign fair rotation',
    description: 'Trigger the rotation engine to assign all unassigned shifts using fewest-first round-robin, respecting leave and rest constraints.',
    prompt: `Use the Shift Management Tool MCP to auto-assign unassigned shifts for the next 14 days.
Call: POST /shifts/auto-assign?start_date=<TODAY>&end_date=<TODAY+13>&overwrite=false
Then call GET /shifts/rotation-stats to confirm fairness — check that no employee has more than 1 extra shift of any type compared to others.`,
    tags: ['rotation', 'auto-assign', 'fairness'],
  },
  {
    id: 'p2',
    category: 'Conflict Detection',
    title: 'Detect and summarise all conflicts',
    description: 'Run the AI conflict detector and produce a manager-ready summary of all scheduling issues.',
    prompt: `Call GET /ai/optimize?start_date=<START>&end_date=<END>.
Summarise the result in this format:
- Coverage: X%
- High severity conflicts: list each with employee name and date
- Recommendations: bullet list
Keep the summary under 150 words, suitable for a team standup.`,
    tags: ['conflicts', 'AI', 'summary'],
  },
  {
    id: 'p3',
    category: 'Leave Management',
    title: 'Approve pending leaves and re-balance',
    description: 'Approve all pending leave requests and then rebalance affected shift assignments.',
    prompt: `Step 1: Call GET /leaves?status=Pending to list all pending leave requests.
Step 2: For each, call POST /leaves/{leave_id}/approve with { "approved_by": 1, "status": "Approved" }.
Step 3: Call POST /shifts/auto-assign?overwrite=true to re-balance shifts accounting for the newly approved leaves.
Step 4: Report how many leaves were approved and how many shifts were reassigned.`,
    tags: ['leave', 'approval', 'automation'],
  },
  {
    id: 'p4',
    category: 'Workforce Planning',
    title: 'Workload utilisation report',
    description: 'Analyse employee workload for a date range and flag anyone overutilised or underutilised.',
    prompt: `Call GET /ai/workload?start_date=<START>&end_date=<END>.
Format the result as a table: Employee | Shifts | Hours | Utilisation% | Status
Flag anyone with status "Overworked" in red and "Underutilized" in yellow.
Add a one-line recommendation for each flagged employee.`,
    tags: ['workload', 'utilisation', 'HR'],
  },
  {
    id: 'p5',
    category: 'Onboarding',
    title: 'Add a new team member and assign their first shift',
    description: 'Create an employee record, find the next unassigned shift matching their level, and assign it.',
    prompt: `Step 1: Call POST /employees with the new employee's details (name, email, position=L2 or L3, department=Engineering, employment_type=Full-time, hire_date=today).
Step 2: Call GET /shifts/unassigned to find the next available shift matching their position.
Step 3: Call POST /shifts/{shift_id}/assign with { "employee_id": <new_id> }.
Step 4: Confirm by calling GET /shifts/{shift_id} and report the assignment details.`,
    tags: ['onboarding', 'employee', 'assign'],
  },
  {
    id: 'p6',
    category: 'Rotation Fairness',
    title: 'Check and fix rotation imbalance',
    description: 'Identify employees with skewed shift-type distribution and trigger a targeted rebalance.',
    prompt: `Call GET /shifts/rotation-stats?start_date=<START>&end_date=<END>.
Identify any employee where one shift type is more than 2x another shift type (e.g., 5 S1 but only 1 S5).
Report: "Employee X has imbalanced distribution: S1=5, S5=1 — recommend rebalance."
Then call POST /shifts/auto-assign?overwrite=true to redistribute.
Re-run rotation-stats and confirm improvement.`,
    tags: ['fairness', 'rotation', 'rebalance'],
  },
];

// ── MCP Tools Catalog ───────────────────────────────────────────────────────

const MCP_TOOLS = [
  {
    name: 'list_employees_mcp',
    description: 'List all employees with optional department and position filters.',
    inputs: 'department?: string, position?: string',
    output: 'Employee[]',
  },
  {
    name: 'create_employee_mcp',
    description: 'Create a new employee record.',
    inputs: 'name, email, position, department, employment_type, hire_date',
    output: 'Employee',
  },
  {
    name: 'list_shifts_mcp',
    description: 'List shifts with optional filters for department, status, and date range.',
    inputs: 'department?, status?, start_date?, end_date?',
    output: 'ShiftWithEmployee[]',
  },
  {
    name: 'assign_shift_mcp',
    description: 'Assign a shift to an employee by IDs.',
    inputs: 'shift_id: int, employee_id: int',
    output: 'Shift',
  },
  {
    name: 'request_leave_mcp',
    description: 'Submit a leave request for an employee.',
    inputs: 'employee_id, leave_type, start_date, end_date, reason?',
    output: 'Leave',
  },
  {
    name: 'optimize_shifts_mcp',
    description: 'Run AI analysis over a date range — returns coverage %, conflicts, and recommendations.',
    inputs: 'start_date: string, end_date: string',
    output: 'ShiftOptimizationResult',
  },
];

// ── Adoption Guide steps ────────────────────────────────────────────────────

const ADOPTION_STEPS = [
  {
    step: '1',
    title: 'Fork or copy the repository',
    detail: 'Clone shift_backend/ and shift_frontend/. Update reseed.py with your team members, shift types, and position requirements. Run .venv\\Scripts\\python.exe reseed.py.',
  },
  {
    step: '2',
    title: 'Register the MCP server in IBM Bob',
    detail: 'Add the server URL (http://your-host:8080/mcp/sse) to Bob\'s MCP configuration. Bob will auto-discover all 6 tools and can manage your entire roster in natural language.',
  },
  {
    step: '3',
    title: 'Enable watsonx.ai Granite briefings',
    detail: 'Copy shift_backend/.env.example to .env. Paste in your WATSONX_API_KEY (IBM Cloud IAM) and WATSONX_PROJECT_ID (from dataplatform.cloud.ibm.com). Restart the backend — the Dashboard will show Granite-generated schedule briefings immediately.',
  },
  {
    step: '4',
    title: 'Register as a watsonx Orchestrate (ICA) skill',
    detail: 'Upload shift_backend/openapi_skill.json to IBM watsonx Orchestrate via Skills → Import from OpenAPI. This registers the app as a first-class ICA skill with 12 operations, allowing any IBM consultant to invoke shift management directly from the Orchestrate interface.',
  },
  {
    step: '5',
    title: 'Adapt domain + add IBM App ID auth',
    detail: 'Replace "shifts" with client engagements, project slots, or on-call rotations — the rotation engine, leave logic, conflict detection, and audit trail are domain-agnostic. Add IBM App ID OIDC middleware to capture real user identities in the audit log.',
  },
];

// ── Component ───────────────────────────────────────────────────────────────

export function Accelerator() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = ['All', ...Array.from(new Set(BOB_PROMPTS.map(p => p.category)))];

  const filtered = activeCategory === 'All'
    ? BOB_PROMPTS
    : BOB_PROMPTS.filter(p => p.category === activeCategory);

  const copyPrompt = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      toast.success('Prompt copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🚀</span>
            <h1 className="text-4xl font-bold text-white">IBM Bob Consulting Accelerator</h1>
          </div>
          <p className="text-gray-400 max-w-2xl">
            Reusable prompts, MCP tool catalog, and adoption guide — designed so other consulting teams can fork this tool and deploy it with IBM Bob in under an hour.
          </p>
        </motion.div>

        {/* How it connects to Bob */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-6 mb-8"
        >
          <h2 className="text-white font-semibold text-lg mb-3">🤖 How this integrates with IBM Bob</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="bg-white/5 rounded-lg p-4">
              <div className="text-blue-400 font-semibold mb-1">FastMCP Server</div>
              <p className="text-gray-400">The backend exposes 6 MCP tools at <code className="text-blue-300">/mcp/sse</code>. Register this URL in Bob's tool config and Bob can call all operations in natural language.</p>
            </div>
            <div className="bg-white/5 rounded-lg p-4">
              <div className="text-purple-400 font-semibold mb-1">Prompt Library</div>
              <p className="text-gray-400">Each prompt below is a fully-formed Bob instruction. Copy it, paste into Bob's chat, and it will chain the correct API calls to complete the task.</p>
            </div>
            <div className="bg-white/5 rounded-lg p-4">
              <div className="text-green-400 font-semibold mb-1">Audit Trail</div>
              <p className="text-gray-400">Every action Bob takes is recorded in the audit log with timestamp and resource ID — giving full observability of AI-driven operations.</p>
            </div>
          </div>
        </motion.div>

        {/* Category filter */}
        <div className="flex gap-2 flex-wrap mb-6">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                activeCategory === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Prompt cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-12">
          {filtered.map((prompt, i) => (
            <motion.div
              key={prompt.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="bg-white/5 border border-white/10 rounded-xl p-5 hover:border-blue-500/30 transition-all group"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className="text-xs text-blue-400 font-semibold uppercase tracking-wider">{prompt.category}</span>
                  <h3 className="text-white font-semibold text-base mt-0.5">{prompt.title}</h3>
                </div>
                <button
                  onClick={() => copyPrompt(prompt.id, prompt.prompt)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    copiedId === prompt.id
                      ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                      : 'bg-white/5 text-gray-400 hover:bg-blue-500/20 hover:text-blue-300 border border-white/10'
                  }`}
                >
                  {copiedId === prompt.id ? '✓ Copied' : '📋 Copy'}
                </button>
              </div>
              <p className="text-gray-400 text-sm mb-3">{prompt.description}</p>
              <pre className="bg-black/30 border border-white/5 rounded-lg p-3 text-xs text-gray-300 whitespace-pre-wrap font-mono overflow-auto max-h-40">
                {prompt.prompt}
              </pre>
              <div className="flex gap-2 mt-3 flex-wrap">
                {prompt.tags.map(tag => (
                  <span key={tag} className="text-xs bg-white/5 text-gray-500 px-2 py-0.5 rounded-full">#{tag}</span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* MCP Tools catalog */}
        <div className="mb-12">
          <h2 className="text-white text-xl font-bold mb-4">🔧 MCP Tools Catalog</h2>
          <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
                  <th className="px-5 py-3 text-left">Tool</th>
                  <th className="px-5 py-3 text-left">Description</th>
                  <th className="px-5 py-3 text-left">Inputs</th>
                  <th className="px-5 py-3 text-left">Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {MCP_TOOLS.map(tool => (
                  <tr key={tool.name} className="hover:bg-white/5">
                    <td className="px-5 py-3 font-mono text-blue-300 text-xs whitespace-nowrap">{tool.name}</td>
                    <td className="px-5 py-3 text-gray-300">{tool.description}</td>
                    <td className="px-5 py-3 font-mono text-gray-400 text-xs">{tool.inputs}</td>
                    <td className="px-5 py-3 font-mono text-green-400 text-xs">{tool.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Adoption guide */}
        <div>
          <h2 className="text-white text-xl font-bold mb-4">📖 Adoption Guide — Deploy for Your Team in 5 Steps</h2>
          <div className="space-y-3">
            {ADOPTION_STEPS.map((step, i) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className="flex gap-4 bg-white/5 border border-white/10 rounded-xl p-5"
              >
                <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex-shrink-0 flex items-center justify-center text-white font-bold text-sm">
                  {step.step}
                </div>
                <div>
                  <h3 className="text-white font-semibold mb-1">{step.title}</h3>
                  <p className="text-gray-400 text-sm">{step.detail}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

// Made with Bob
