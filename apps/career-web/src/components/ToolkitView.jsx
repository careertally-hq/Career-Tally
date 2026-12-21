import React, { useState } from 'react';
import { ComingSoonPanel } from './ComingSoonPanel.jsx';
import { FeedbackPanel } from './FeedbackPanel.jsx';

const TOOL_TABS = [
  { id: 'linkedin', label: 'LinkedIn Builder' },
  { id: 'career-dev', label: 'Career Development' },
  { id: 'prompts', label: 'Prompt Library' },
  { id: 'feedback', label: 'Feedback' }
];

export function ToolkitView({ token, feedbackItems, onSubmitFeedback, feedbackLoading, feedbackError }) {
  const [subTab, setSubTab] = useState('linkedin');

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Growth & Intelligence</p>
        <h1 className="text-xl font-semibold text-slate-100">Toolkit</h1>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {TOOL_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
              subTab === t.id
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-surface text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'linkedin' && (
        <ComingSoonPanel
          title="LinkedIn Builder"
          description="Draft evidence-backed headlines, About summaries, and role bullets synced with your verified career ledger."
          roadmapNote="Planned as a dedicated builder module after Phase 1."
        />
      )}

      {subTab === 'career-dev' && (
        <ComingSoonPanel
          title="Career Development"
          description="Track recurring skill gaps across target jobs and plan learning milestones."
          roadmapNote="Planned alongside JD requirement extraction."
        />
      )}

      {subTab === 'prompts' && (
        <ComingSoonPanel
          title="Prompt Library"
          description="Reusable prompts for tailoring bullets, outreach messages, and interview prep."
          roadmapNote="Planned as part of the Toolkit expansion."
        />
      )}

      {subTab === 'feedback' && (
        <FeedbackPanel
          token={token}
          feedbackItems={feedbackItems}
          onSubmitFeedback={onSubmitFeedback}
          loading={feedbackLoading}
          error={feedbackError}
        />
      )}
    </div>
  );
}