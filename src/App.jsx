import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LedgerProvider } from './context/LedgerContext';
import { AppShell } from './components/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { NewInvoicePage } from './pages/NewInvoicePage';
import { ClientsPage } from './pages/ClientsPage';
import { TaxSummaryPage } from './pages/TaxSummaryPage';

export default function App() {
  return (
    <BrowserRouter>
      <LedgerProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/new" element={<NewInvoicePage />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/tax-summary" element={<TaxSummaryPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </LedgerProvider>
    </BrowserRouter>
  );
}
