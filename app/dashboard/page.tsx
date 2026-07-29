// app/dashboard/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Store,
  Wrench,
  UserCheck,
  LogOut,
  PlusCircle,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Building,
} from 'lucide-react';

interface Ticket {
  id: string;
  description: string;
  location_in_store: string;
  ai_classification_category: string;
  ai_classification_subcategory: string;
  ai_priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  sla_deadline: string;
  status: 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'ESCALATED';
  created_at: string;
  store: { name: string; city: string };
  reporter: { username: string };
  assigned_provider?: { company_name: string };
}

export default function DashboardPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  // Form states for Store Register issue filing
  const [description, setDescription] = useState('');
  const [locationInStore, setLocationInStore] = useState('');
  const [aiResult, setAiResult] = useState<any>(null);

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push('/login');
    } else if (authStatus === 'authenticated') {
      fetchTickets();
    }
  }, [authStatus, router]);

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/tickets');
      const data = await res.json();
      if (res.ok) {
        setTickets(data.tickets || []);
      }
    } catch (err) {
      console.error('Failed to fetch tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setAiResult(null);

    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description,
          location_in_store: locationInStore,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setAiResult(data);
        setDescription('');
        setLocationInStore('');
        fetchTickets();
      } else {
        alert(data.error || 'Failed to process ticket');
      }
    } catch (err) {
      alert('An error occurred');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (ticketId: string, newStatus: string, remark?: string) => {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, remark }),
      });

      if (res.ok) {
        fetchTickets();
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  if (authStatus === 'loading' || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-500" />
          <span>Loading Dashboard...</span>
        </div>
      </div>
    );
  }

  const role = session.user.role;

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'CRITICAL':
        return 'bg-red-500/10 border-red-500/30 text-red-400';
      case 'HIGH':
        return 'bg-orange-500/10 border-orange-500/30 text-orange-400';
      case 'MEDIUM':
        return 'bg-amber-500/10 border-amber-500/30 text-amber-400';
      default:
        return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400';
      case 'IN_PROGRESS':
        return 'bg-blue-500/10 border-blue-500/30 text-blue-400';
      case 'ASSIGNED':
        return 'bg-purple-500/10 border-purple-500/30 text-purple-400';
      case 'ESCALATED':
        return 'bg-red-500/10 border-red-500/30 text-red-400';
      default:
        return 'bg-slate-500/10 border-slate-500/30 text-slate-400';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-12">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/20 border border-blue-500/30 rounded-lg text-blue-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-100 text-sm">Smart Issue Routing</h1>
              <p className="text-[10px] text-slate-400">AI Field Service Platform</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-full text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-300 font-medium">{session.user.username}</span>
              <span className="text-slate-600">|</span>
              <span className="text-blue-400 font-semibold text-[10px] uppercase tracking-wide">
                {role}
              </span>
            </div>

            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* KPI Metrics Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Total Tickets</div>
              <div className="text-2xl font-bold text-slate-100 mt-1">{tickets.length}</div>
            </div>
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg">
              <Building className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Active / In Progress</div>
              <div className="text-2xl font-bold text-blue-400 mt-1">
                {tickets.filter((t) => t.status === 'ASSIGNED' || t.status === 'IN_PROGRESS').length}
              </div>
            </div>
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">Resolved</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {tickets.filter((t) => t.status === 'RESOLVED').length}
              </div>
            </div>
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400">SLA Escalations</div>
              <div className="text-2xl font-bold text-red-400 mt-1">
                {tickets.filter((t) => t.status === 'ESCALATED').length}
              </div>
            </div>
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Store Register View: Form to File New Ticket */}
        {(role === 'STORE_REGISTER' || role === 'ADMIN') && (
          <div className="mb-10 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-blue-400" />
              <h2 className="text-base font-bold text-slate-100">
                Report Issue (Triggers AI Multi-Agent Pipeline)
              </h2>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Describe Maintenance Problem (Natural Language)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Walk-in freezer in aisle 4 is leaking water and temperature rose to 46F."
                    className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-100 text-sm placeholder-slate-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Location in Store
                  </label>
                  <input
                    type="text"
                    value={locationInStore}
                    onChange={(e) => setLocationInStore(e.target.value)}
                    placeholder="e.g. Aisle 4 - Bakery Freezer"
                    className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-100 text-sm placeholder-slate-600"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs rounded-xl transition flex items-center gap-2 disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>AI Agents Orchestrating...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>Submit & Auto-Route Ticket</span>
                  </>
                )}
              </button>
            </form>

            {/* AI Execution Banner Result */}
            {aiResult && (
              <div className="mt-6 p-4 bg-slate-950 border border-blue-500/30 rounded-xl">
                <div className="flex items-center gap-2 text-blue-400 text-xs font-bold mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>AI Pipeline Execution Result:</span>
                </div>
                <div className="text-xs text-slate-300 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-400">Category:</span>{' '}
                    {aiResult.classification?.category} ({aiResult.classification?.subcategory})
                  </div>
                  <div>
                    <span className="font-semibold text-slate-400">Priority:</span>{' '}
                    <span className="text-red-400 font-bold">{aiResult.classification?.priority}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-400">Assigned Technician:</span>{' '}
                    <span className="text-emerald-400 font-semibold">{aiResult.assignedProvider}</span>
                  </div>
                  <div className="text-slate-500 text-[11px] mt-1">{aiResult.reasoning}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tickets List View */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Store className="w-5 h-5 text-blue-400" />
              <span>Maintenance Tickets Queue</span>
            </h2>

            <button
              onClick={fetchTickets}
              className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition"
              title="Refresh Queue"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {tickets.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              No tickets found in queue.
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-5 transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2.5 py-0.5 border rounded-full text-[10px] font-bold ${getPriorityBadge(t.ai_priority)}`}>
                        {t.ai_priority}
                      </span>

                      <span className={`px-2.5 py-0.5 border rounded-full text-[10px] font-bold ${getStatusBadge(t.status)}`}>
                        {t.status}
                      </span>

                      <span className="text-xs font-semibold text-slate-300">
                        {t.ai_classification_category} • {t.ai_classification_subcategory}
                      </span>
                    </div>

                    <p className="text-sm text-slate-200 font-medium">{t.description}</p>

                    <div className="text-xs text-slate-500 flex items-center gap-4 flex-wrap">
                      <span>Location: {t.location_in_store}</span>
                      <span>Store: {t.store?.name}</span>
                      {t.assigned_provider && (
                        <span className="text-blue-400 font-medium">
                          Assigned: {t.assigned_provider.company_name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Provider Technician Action Controls */}
                  {role === 'SERVICE_PROVIDER_USER' && (
                    <div className="flex items-center gap-2">
                      {t.status === 'ASSIGNED' && (
                        <button
                          onClick={() => handleUpdateStatus(t.id, 'IN_PROGRESS', 'Technician started job')}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition"
                        >
                          Start Job
                        </button>
                      )}

                      {t.status === 'IN_PROGRESS' && (
                        <button
                          onClick={() => handleUpdateStatus(t.id, 'RESOLVED', 'Issue resolved by technician')}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
