import { useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import PeriodFilter from './components/PeriodFilter.jsx';
import KPICards from './components/KPICards.jsx';
import SalesTable from './components/SalesTable.jsx';
import CategoryBreakdown from './components/CategoryBreakdown.jsx';
import sales from '../data/sales.json';
import team from '../data/team.json';
import config from '../data/config.json';

const PERIOD_OPTIONS = [
  { id: 'last7', label: 'Últimos 7 días' },
  { id: 'month', label: 'Este mes' },
  { id: 'quarter', label: 'Últimos 3 meses' },
];

const CATEGORY_COLORS = {
  Electrónica: '#3B82F6',
  Ropa: '#8B5CF6',
  Hogar: '#F59E0B',
  Alimentos: '#10B981',
  Deportes: '#EF4444',
};

function parseLocalDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function subtractMonths(date, months) {
  return new Date(date.getFullYear(), date.getMonth() - months, 1);
}

function formatShortDate(date) {
  return date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

function getDateRange(period, reportDate) {
  if (period === 'last7') {
    return {
      start: addDays(reportDate, -6),
      end: reportDate,
    };
  }

  if (period === 'quarter') {
    return {
      start: subtractMonths(startOfMonth(reportDate), 2),
      end: reportDate,
    };
  }

  return {
    start: startOfMonth(reportDate),
    end: reportDate,
  };
}

function getPreviousRange(range) {
  const days = Math.round((range.end - range.start) / 86400000) + 1;
  const end = addDays(range.start, -1);
  const start = addDays(end, -(days - 1));

  return { start, end };
}

function isWithinRange(transaction, range) {
  const date = parseLocalDate(transaction.fecha);
  return date >= range.start && date <= range.end;
}

function summarizeTransactions(transactions) {
  const totalSales = transactions.reduce((sum, item) => sum + item.monto, 0);
  const transactionCount = transactions.length;
  const averageTicket = transactionCount === 0 ? 0 : totalSales / transactionCount;

  return {
    totalSales,
    transactionCount,
    averageTicket,
  };
}

function percentChange(current, previous) {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }

  return ((current - previous) / previous) * 100;
}

function buildSellerRows(currentTransactions, previousTransactions, totalSales) {
  return team.map((seller) => {
    const current = currentTransactions.filter((item) => item.vendedor === seller.nombre);
    const previous = previousTransactions.filter((item) => item.vendedor === seller.nombre);
    const currentSummary = summarizeTransactions(current);
    const previousSummary = summarizeTransactions(previous);

    return {
      name: seller.nombre,
      color: seller.color,
      totalSales: currentSummary.totalSales,
      transactions: currentSummary.transactionCount,
      averageTicket: currentSummary.averageTicket,
      change: percentChange(currentSummary.totalSales, previousSummary.totalSales),
      share: totalSales === 0 ? 0 : (currentSummary.totalSales / totalSales) * 100,
    };
  });
}

function buildCategoryRows(currentTransactions, totalSales) {
  const categoryTotals = currentTransactions.reduce((totals, item) => {
    totals[item.categoria] = (totals[item.categoria] || 0) + item.monto;
    return totals;
  }, {});

  return Object.entries(categoryTotals)
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: totalSales === 0 ? 0 : (amount / totalSales) * 100,
      color: CATEGORY_COLORS[name] || '#1E3A5F',
    }))
    .sort((a, b) => b.amount - a.amount);
}

function App() {
  const [selectedPeriod, setSelectedPeriod] = useState('month');

  const reportDate = useMemo(() => {
    const maxDate = sales.reduce((latest, transaction) => {
      const date = parseLocalDate(transaction.fecha);
      return date > latest ? date : latest;
    }, parseLocalDate(sales[0].fecha));

    return maxDate;
  }, []);

  const dashboard = useMemo(() => {
    const range = getDateRange(selectedPeriod, reportDate);
    const previousRange = getPreviousRange(range);
    const currentTransactions = sales.filter((item) => isWithinRange(item, range));
    const previousTransactions = sales.filter((item) => isWithinRange(item, previousRange));
    const currentSummary = summarizeTransactions(currentTransactions);
    const previousSummary = summarizeTransactions(previousTransactions);
    const goalPercentage =
      config.meta_mensual === 0 ? 0 : (currentSummary.totalSales / config.meta_mensual) * 100;

    return {
      range,
      previousRange,
      currentSummary,
      kpis: {
        totalSales: currentSummary.totalSales,
        totalSalesChange: percentChange(currentSummary.totalSales, previousSummary.totalSales),
        transactions: currentSummary.transactionCount,
        transactionsChange: percentChange(
          currentSummary.transactionCount,
          previousSummary.transactionCount,
        ),
        averageTicket: currentSummary.averageTicket,
        averageTicketChange: percentChange(
          currentSummary.averageTicket,
          previousSummary.averageTicket,
        ),
        goal: config.meta_mensual,
        goalPercentage,
      },
      sellerRows: buildSellerRows(
        currentTransactions,
        previousTransactions,
        currentSummary.totalSales,
      ),
      categoryRows: buildCategoryRows(currentTransactions, currentSummary.totalSales),
    };
  }, [selectedPeriod, reportDate]);

  const periodLabel = `Mostrando datos de: ${formatShortDate(dashboard.range.start)} - ${formatShortDate(
    dashboard.range.end,
  )} ${dashboard.range.end.getFullYear()}`;

  return (
    <div className="app-shell">
      <Header teamName={config.nombre_equipo} reportDate={reportDate} />

      <main className="dashboard">
        <PeriodFilter
          options={PERIOD_OPTIONS}
          selectedPeriod={selectedPeriod}
          onChange={setSelectedPeriod}
          periodLabel={periodLabel}
        />

        <KPICards kpis={dashboard.kpis} />

        <section className="dashboard-grid" aria-label="Metricas detalladas de ventas">
          <SalesTable rows={dashboard.sellerRows} totalSales={dashboard.currentSummary.totalSales} />
          <CategoryBreakdown rows={dashboard.categoryRows} />
        </section>
      </main>
    </div>
  );
}

export default App;
