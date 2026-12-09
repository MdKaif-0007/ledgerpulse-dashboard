import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Clock, FilePlus2, Mail, MapPin, Plus, Search, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatINR } from '../utils/formatters';
import { INDIAN_STATES, SELLER_PROFILE } from '../utils/gstEngine';

export function ClientsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { clients, addClient } = useLedger();

  const highlightId = searchParams.get('highlight');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    gstin: '',
    stateCode: '27',
    billingAddress: '',
  });
  const [formError, setFormError] = useState('');

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.gstin.toLowerCase().includes(q) ||
        c.stateName.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const handleGstinChange = (val) => {
    const upper = val.toUpperCase();
    const prefix = upper.slice(0, 2);
    setForm((prev) => ({
      ...prev,
      gstin: upper,
      stateCode: INDIAN_STATES[prefix] ? prefix : prev.stateCode,
    }));
  };

  const handleCreateClient = (e) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.gstin.trim() || !form.email.trim()) {
      setFormError('Company name, email, and 15-character GSTIN are required.');
      return;
    }
    if (form.gstin.trim().length !== 15) {
      setFormError('GSTIN must be 15 characters (e.g., 27AABCU9603R1ZM).');
      return;
    }
    addClient({
      ...form,
      stateName: INDIAN_STATES[form.stateCode] || 'Maharashtra',
    });
    setForm({
      companyName: '',
      contactName: '',
      email: '',
      gstin: '',
      stateCode: '27',
      billingAddress: '',
    });
    setFormError('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px] tracking-tight text-[#1a2c44]">Clients</h1>
          <p className="mt-1 text-[13px] text-[#3c4f69]">
            B2B customer directory with GSTIN state-code tax mapping, payment velocity, and 1-click invoicing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3c4f69]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, GSTIN, state..."
              aria-label="Search clients"
              className="w-56 rounded-[6px] bg-[#f4f7fa] py-1.5 pl-8 pr-3 text-[13px] text-[#1a2c44] placeholder:text-[#87909f] ring-1 ring-[#d4dee9] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3.5 py-2 text-[13px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add client
          </button>
        </div>
      </div>

      {/* Client Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredClients.map((client) => {
          const isIntra = client.stateCode === SELLER_PROFILE.stateCode;
          const isHighlighted = highlightId === client.id;
          return (
            <div
              key={client.id}
              className={`flex flex-col justify-between rounded-[8px] bg-white p-5 transition duration-150 ${
                isHighlighted
                  ? 'ring-2 ring-[#533afd]'
                  : 'ring-1 ring-[#d4dee9] hover:ring-[#87909f]'
              }`}
            >
              <div>
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#f4f7fa] text-[#3c4f69] ring-1 ring-[#d4dee9]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-[14px] font-semibold leading-snug text-[#1a2c44]">
                      {client.companyName}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-[#3c4f69]">{client.contactName}</p>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[4px] bg-[#f4f7fa] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9]">
                    {client.gstin}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-[4px] bg-white px-2 py-0.5 text-[11px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9]">
                    <MapPin className="h-3 w-3 text-[#87909f]" />
                    {client.stateCode} ({client.stateName})
                  </span>
                  <span
                    className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      isIntra ? 'bg-[#f5f4ff] text-[#533afd]' : 'bg-[#f4f7fa] text-[#1a2c44]'
                    }`}
                  >
                    {isIntra ? 'CGST+SGST' : 'IGST'}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-[6px] bg-[#f4f7fa] p-3 ring-1 ring-[#e3e8ee]">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                      Total Billed
                    </p>
                    <p className="mt-0.5 tabular-nums text-[12px] font-semibold text-[#1a2c44]">
                      {formatINR(client.totalBilled, { whole: true })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                      Total Paid
                    </p>
                    <p className="mt-0.5 tabular-nums text-[12px] font-semibold text-emerald-700">
                      {formatINR(client.totalPaid, { whole: true })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                      Avg Delay
                    </p>
                    <p className="mt-0.5 inline-flex items-center justify-end gap-1 tabular-nums text-[12px] font-semibold text-[#1a2c44]">
                      <Clock className="h-3 w-3 text-[#3c4f69]" />
                      {client.avgPaymentDelayDays}d
                    </p>
                  </div>
                </div>

                <p className="mt-3 flex items-center gap-1.5 truncate text-[12px] text-[#3c4f69]">
                  <Mail className="h-3 w-3 shrink-0 text-[#87909f]" />
                  <span className="truncate">{client.email}</span>
                </p>
              </div>

              <div className="mt-4 border-t border-[#e3e8ee] pt-3.5">
                <button
                  type="button"
                  onClick={() => navigate(`/invoices/new?clientId=${client.id}`)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[6px] bg-white px-3 py-2 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
                >
                  <FilePlus2 className="h-3.5 w-3.5 text-[#533afd]" />
                  Create invoice
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Client Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[8px] bg-white p-6 shadow-2xl ring-1 ring-[#d4dee9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3.5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1a2c44]">Add B2B Client</h2>
                <p className="text-[12px] text-[#3c4f69]">
                  State code auto-detects from the first two digits of the client GSTIN.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-[6px] p-1 text-[#3c4f69] hover:bg-[#f4f7fa]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="mt-4 space-y-3.5">
              {formError && (
                <div className="rounded-[6px] bg-rose-50 px-3 py-2 text-[12px] text-rose-800 ring-1 ring-rose-200">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Company Legal Name *</label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  placeholder="e.g., Deccan Fintech Services Pvt. Ltd."
                  className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Contact Person</label>
                  <input
                    type="text"
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    placeholder="e.g., Priya Nair"
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Accounts Email *</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="ap@company.in"
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">15-Digit GSTIN *</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={form.gstin}
                    onChange={(e) => handleGstinChange(e.target.value)}
                    placeholder="29AABCU9603R1ZM"
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 font-mono text-[13px] uppercase text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Place of Supply State</label>
                  <select
                    value={form.stateCode}
                    onChange={(e) => setForm({ ...form, stateCode: e.target.value })}
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  >
                    {Object.entries(INDIAN_STATES).map(([code, name]) => (
                      <option key={code} value={code}>
                        {code} ({name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Billing Address</label>
                <textarea
                  rows={2}
                  value={form.billingAddress}
                  onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                  placeholder="Registered office street, city, PIN code"
                  className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e3e8ee] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[6px] bg-white px-3.5 py-2 text-[12px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[6px] bg-[#533afd] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#675dff]"
                >
                  Save client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
