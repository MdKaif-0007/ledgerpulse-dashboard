import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { SEED_CLIENTS, SEED_EXPENSES, SEED_INVOICES } from '../data/seedData';
import { calculateInvoiceTotals, INDIAN_STATES } from '../utils/gstEngine';
import { formatINR, round2 } from '../utils/formatters';

const STORAGE_KEYS = {
  clients: 'ledgerpulse_v1_clients',
  invoices: 'ledgerpulse_v1_invoices',
  expenses: 'ledgerpulse_v1_expenses',
};

const LedgerContext = createContext(null);

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function LedgerProvider({ children }) {
  const [clients, setClients] = useState(() => loadFromStorage(STORAGE_KEYS.clients, SEED_CLIENTS));
  const [invoices, setInvoices] = useState(() => loadFromStorage(STORAGE_KEYS.invoices, SEED_INVOICES));
  const [expenses, setExpenses] = useState(() => loadFromStorage(STORAGE_KEYS.expenses, SEED_EXPENSES));
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.clients, JSON.stringify(clients));
    } catch {
      // Ignore storage quota errors in restricted contexts
    }
  }, [clients]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(invoices));
    } catch {
      // Ignore storage quota errors
    }
  }, [invoices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
    } catch {
      // Ignore storage quota errors
    }
  }, [expenses]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title, description = '', tone = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const resetDemoData = useCallback(() => {
    setClients(SEED_CLIENTS);
    setInvoices(SEED_INVOICES);
    setExpenses(SEED_EXPENSES);
    try {
      localStorage.setItem(STORAGE_KEYS.clients, JSON.stringify(SEED_CLIENTS));
      localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(SEED_INVOICES));
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(SEED_EXPENSES));
    } catch {
      // ignore
    }
    showToast('Demo sandbox reset', 'All 6 clients, 16 invoices, and 7 expenses restored to initial state.');
  }, [showToast]);

  const nextInvoiceNumber = useMemo(() => {
    const maxNum = invoices.reduce((max, inv) => {
      const match = String(inv.invoiceNumber || '').match(/LP-2026-(\d+)/i);
      if (match) {
        const val = parseInt(match[1], 10);
        return val > max ? val : max;
      }
      return max;
    }, 16);
    return `LP-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }, [invoices]);

  const enrichedClients = useMemo(() => {
    return clients.map((client) => {
      const clientInvoices = invoices.filter((inv) => inv.clientId === client.id && inv.status !== 'draft');
      const totalBilled = round2(clientInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0));
      const totalPaid = round2(clientInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0));
      const outstanding = round2(Math.max(0, totalBilled - totalPaid));
      return {
        ...client,
        totalBilled,
        totalPaid,
        outstanding,
        invoiceCount: clientInvoices.length,
      };
    });
  }, [clients, invoices]);

  const addClient = useCallback(
    (payload) => {
      const cleanGstin = String(payload.gstin || '').trim().toUpperCase();
      const derivedCode = cleanGstin.slice(0, 2);
      const stateCode = payload.stateCode || (INDIAN_STATES[derivedCode] ? derivedCode : '27');
      const stateName = INDIAN_STATES[stateCode] || payload.stateName || 'Maharashtra';

      const newClient = {
        id: `cli-${Date.now()}`,
        companyName: payload.companyName.trim(),
        contactName: payload.contactName.trim(),
        email: payload.email.trim(),
        gstin: cleanGstin,
        stateCode,
        stateName,
        billingAddress: payload.billingAddress.trim(),
        avgPaymentDelayDays: 0,
      };
      setClients((prev) => [newClient, ...prev]);
      showToast('Client added', `${newClient.companyName} (${newClient.stateName}) is ready for billing.`);
      return newClient;
    },
    [showToast]
  );

  const createInvoice = useCallback(
    (payload) => {
      const client = clients.find((c) => c.id === payload.clientId);
      if (!client) return null;

      const totals = calculateInvoiceTotals(payload.lineItems, client.stateCode);
      const nowIso = new Date().toISOString();
      const status = payload.status === 'draft' ? 'draft' : 'pending';
      const invNumber = payload.invoiceNumber?.trim() || nextInvoiceNumber;

      const events =
        status === 'draft'
          ? [{ label: `Draft Created (${invNumber})`, timestamp: nowIso }]
          : [
              { label: `Invoice Created (${invNumber})`, timestamp: nowIso },
              { label: `Sent to Client (${client.email})`, timestamp: nowIso },
            ];

      const newInvoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: invNumber,
        clientId: client.id,
        clientName: client.companyName,
        clientGstin: client.gstin,
        clientStateCode: client.stateCode,
        clientStateName: client.stateName,
        clientAddress: client.billingAddress,
        clientEmail: client.email,
        issueDate: payload.issueDate,
        dueDate: payload.dueDate,
        paidDate: null,
        taxType: totals.taxType,
        lineItems: payload.lineItems.map((l) => ({
          desc: l.desc,
          hsn: l.hsn,
          qty: Number(l.qty) || 0,
          rate: Number(l.rate) || 0,
          discount: Number(l.discount) || 0,
          gstRate: Number(l.gstRate) || 0,
        })),
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        amountPaid: 0,
        status,
        notes: payload.notes || '',
        events,
      };

      setInvoices((prev) => [newInvoice, ...prev]);
      showToast(
        status === 'draft' ? `Draft ${invNumber} saved` : `Invoice ${invNumber} issued`,
        `${client.companyName} • ${formatINR(totals.grandTotal)}`
      );
      return newInvoice;
    },
    [clients, nextInvoiceNumber, showToast]
  );

  const recordPayment = useCallback(
    (invoiceId, amount, methodLabel = 'Customer Payment') => {
      const target = invoices.find((inv) => inv.id === invoiceId);
      if (!target) return null;

      const remaining = round2(Math.max(0, target.grandTotal - target.amountPaid));
      const paymentAmount = amount == null ? remaining : Math.min(remaining, Math.max(0, round2(amount)));
      if (paymentAmount <= 0 && target.status === 'paid') return target;

      const nowIso = new Date().toISOString();
      const newPaid = round2(target.amountPaid + paymentAmount);
      const isFullyPaid = newPaid >= target.grandTotal - 0.01;
      const nextStatus = isFullyPaid ? 'paid' : target.status === 'draft' ? 'pending' : target.status;

      const updatedInvoice = {
        ...target,
        amountPaid: isFullyPaid ? target.grandTotal : newPaid,
        status: nextStatus,
        paidDate: isFullyPaid ? nowIso.slice(0, 10) : target.paidDate,
        events: [
          ...(target.events || []),
          {
            label: isFullyPaid
              ? `${methodLabel} ${formatINR(paymentAmount)} Recorded (Settled)`
              : `Partial Payment ${formatINR(paymentAmount)} Recorded`,
            timestamp: nowIso,
          },
        ],
      };

      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? updatedInvoice : inv)));
      showToast(
        updatedInvoice.status === 'paid' ? `${updatedInvoice.invoiceNumber} settled` : 'Partial payment recorded',
        `${updatedInvoice.clientName} • ${formatINR(updatedInvoice.amountPaid)} / ${formatINR(updatedInvoice.grandTotal)}`
      );
      return updatedInvoice;
    },
    [invoices, showToast]
  );

  const sendReminder = useCallback(
    (invoiceId) => {
      const targetInv = invoices.find((inv) => inv.id === invoiceId);
      if (!targetInv) return;

      const nowIso = new Date().toISOString();
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== invoiceId) return inv;
          return {
            ...inv,
            events: [
              ...(inv.events || []),
              {
                label: `Payment Reminder Dispatched to ${inv.clientEmail || inv.clientName}`,
                timestamp: nowIso,
              },
            ],
          };
        })
      );
      showToast('Reminder dispatched', `Payment link emailed to ${targetInv.clientName} for ${targetInv.invoiceNumber}.`);
    },
    [invoices, showToast]
  );

  const promoteDraftToPending = useCallback(
    (invoiceId) => {
      const targetInv = invoices.find((inv) => inv.id === invoiceId);
      if (!targetInv || targetInv.status !== 'draft') return;

      const nowIso = new Date().toISOString();
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== invoiceId || inv.status !== 'draft') return inv;
          return {
            ...inv,
            status: 'pending',
            events: [
              ...(inv.events || []),
              { label: `Sent to Client (${inv.clientEmail || inv.clientName})`, timestamp: nowIso },
            ],
          };
        })
      );
      showToast(`${targetInv.invoiceNumber} issued`, 'Moved from Draft to Pending and dispatched to client.');
    },
    [invoices, showToast]
  );

  const addExpense = useCallback(
    (payload) => {
      const newExpense = {
        id: `exp-${Date.now()}`,
        vendor: payload.vendor.trim(),
        category: payload.category.trim(),
        amount: round2(Number(payload.amount) || 0),
        inputGst: round2(Number(payload.inputGst) || 0),
        date: payload.date,
      };
      setExpenses((prev) => [newExpense, ...prev]);
      showToast('Expense logged', `${newExpense.vendor} • ITC ${formatINR(newExpense.inputGst)}`);
      return newExpense;
    },
    [showToast]
  );

  const value = {
    clients: enrichedClients,
    rawClients: clients,
    invoices,
    expenses,
    toasts,
    nextInvoiceNumber,
    showToast,
    dismissToast,
    resetDemoData,
    addClient,
    createInvoice,
    recordPayment,
    sendReminder,
    promoteDraftToPending,
    addExpense,
  };

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
