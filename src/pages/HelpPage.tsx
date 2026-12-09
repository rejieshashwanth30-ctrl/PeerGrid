import React, { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { useApp } from '../context/AppContext';

export function HelpPage() {
  const { showToast } = useApp();
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !message.trim()) {
      showToast({
        title: 'Please fill in both fields',
        variant: 'warning',
      });
      return;
    }
    setTopic('');
    setMessage('');
    showToast({
      title: 'Feedback submitted',
      description: 'Thank you for helping improve PeerGrid.',
      variant: 'success',
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="page-title">Help &amp; Feedback</h1>
        <p className="mt-1 text-[14.5px] text-[var(--text-secondary)]">
          Quick guide to finding collaborators and sharing feedback with the team.
        </p>
      </header>

      <section className="surface-card p-5 sm:p-6 space-y-4">
        <h2 className="section-title">How it works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13.5px]">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-1.5">
            <div className="text-[12px] font-semibold text-[var(--accent)] uppercase tracking-wide">
              1. Discover
            </div>
            <p className="font-medium text-[var(--text-primary)]">Filter by skill &amp; department</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Find ECE, CSE, AIML, Mechanical, or IT students available for projects and hackathons.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-1.5">
            <div className="text-[12px] font-semibold text-[var(--accent)] uppercase tracking-wide">
              2. Post
            </div>
            <p className="font-medium text-[var(--text-primary)]">Create an opportunity</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Describe the role needed and timeline so matching students across classes find it.
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-1.5">
            <div className="text-[12px] font-semibold text-[var(--accent)] uppercase tracking-wide">
              3. Connect
            </div>
            <p className="font-medium text-[var(--text-primary)]">Reach out respectfully</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Use email, phone (if shared), or send a collaboration note directly from any post.
            </p>
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-6 space-y-4">
        <h2 className="section-title">Send Feedback</h2>
        <Input
          label="Subject"
          placeholder="Feature suggestion, department request, or bug report"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Textarea
          label="Details"
          placeholder="Share what would make finding teammates easier for your department."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          maxLength={400}
          showCount
        />
        <div className="flex justify-end">
          <Button type="submit" variant="primary">
            Submit Feedback
          </Button>
        </div>
      </form>
    </div>
  );
}
