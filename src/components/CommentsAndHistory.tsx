import React, { useState } from 'react';
import { History, MessageSquarePlus, Send } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import type { CommentNote, RevisionEntry } from '@/types/domain';
import { formatDateTime } from '@/lib/utils';

export function CommentsAndHistory({
  entityType,
  entityId,
  revisions,
}: {
  entityType: CommentNote['entityType'];
  entityId: string;
  revisions: RevisionEntry[];
}) {
  const { comments, addComment } = useAppStore();
  const [text, setText] = useState('');
  const entityComments = comments.filter((c) => c.entityType === entityType && c.entityId === entityId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addComment(entityType, entityId, text);
    setText('');
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slateBlue-900 dark:text-white">
          <MessageSquarePlus className="h-4 w-4 text-lilac-600" />
          Internal Notes ({entityComments.length})
        </div>
        <form onSubmit={handleSubmit} className="mb-3 flex gap-2">
          <input
            type="text"
            className="input flex-1"
            placeholder="Add an administrative demo note..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn-primary shrink-0 px-3" disabled={!text.trim()}>
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
        {entityComments.length === 0 ? (
          <p className="text-xs text-slateBlue-500 py-3">No notes recorded yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {entityComments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg bg-surface-subtle dark:bg-surface-darkSubtle border border-lilac-100 dark:border-slateBlue-800 p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slateBlue-800 dark:text-slateBlue-100">{c.authorName}</span>
                  <span className="text-slateBlue-400">{formatDateTime(c.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slateBlue-700 dark:text-slateBlue-200">{c.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slateBlue-900 dark:text-white">
          <History className="h-4 w-4 text-slateBlue-500" />
          Revision & Audit History ({revisions.length})
        </div>
        {revisions.length === 0 ? (
          <p className="text-xs text-slateBlue-500 py-3">No revisions logged yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {revisions.map((r) => (
              <div key={r.id} className="relative pl-4 border-l-2 border-lilac-200 dark:border-slateBlue-700">
                <div className="text-xs font-medium text-slateBlue-800 dark:text-slateBlue-100">{r.summary}</div>
                <div className="mt-0.5 text-[10px] text-slateBlue-500">
                  {r.actorName} · {formatDateTime(r.timestamp)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
