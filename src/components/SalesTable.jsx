import { useMemo, useState } from 'react';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const preciseCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-US');

const columns = [
  { key: 'name', label: 'Vendedor' },
  { key: 'totalSales', label: 'Ventas totales' },
  { key: 'transactions', label: 'Transacciones' },
  { key: 'averageTicket', label: 'Ticket promedio' },
  { key: 'change', label: 'vs. Mes anterior' },
  { key: 'share', label: 'Barra de progreso' },
];

function getInitials(name) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function ChangeValue({ value }) {
  if (value === null) {
    return <span className="table-change neutral">Sin datos</span>;
  }

  const isPositive = value >= 0;
  const arrow = isPositive ? '↑' : '↓';

  return (
    <span className={isPositive ? 'table-change positive' : 'table-change negative'}>
      {arrow} {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function compareRows(a, b, column) {
  const first = a[column];
  const second = b[column];

  if (typeof first === 'string') {
    return first.localeCompare(second, 'es');
  }

  if (first === null && second === null) {
    return 0;
  }

  if (first === null) {
    return -1;
  }

  if (second === null) {
    return 1;
  }

  return first - second;
}

function SalesTable({ rows, totalSales }) {
  const [sortColumn, setSortColumn] = useState('totalSales');
  const [sortDirection, setSortDirection] = useState('desc');
  const bestSeller = rows.reduce(
    (best, row) => (row.totalSales > best.totalSales ? row : best),
    rows[0],
  );

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      const comparison = compareRows(a, b, sortColumn);
      return sortDirection === 'asc' ? comparison : comparison * -1;
    });
  }, [rows, sortColumn, sortDirection]);

  const totals = useMemo(() => {
    const transactions = rows.reduce((sum, row) => sum + row.transactions, 0);

    return {
      totalSales,
      transactions,
      averageTicket: transactions === 0 ? 0 : totalSales / transactions,
    };
  }, [rows, totalSales]);

  function handleSort(column) {
    if (column === sortColumn) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortColumn(column);
    setSortDirection('desc');
  }

  return (
    <section className="card table-card" aria-labelledby="sales-table-title">
      <div className="section-heading">
        <div>
          <p className="card-eyebrow">Rendimiento del equipo</p>
          <h2 id="sales-table-title">Ventas por vendedor</h2>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  <button type="button" onClick={() => handleSort(column.key)}>
                    {column.label}
                    <span aria-hidden="true" className="sort-icon">
                      {sortColumn === column.key ? (sortDirection === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => (
              <tr className={row.name === bestSeller.name ? 'top-seller' : ''} key={row.name}>
                <td>
                  <div className="seller-cell">
                    <span className="avatar" style={{ backgroundColor: row.color }}>
                      {getInitials(row.name)}
                    </span>
                    <span>
                      <strong>
                        {row.name === bestSeller.name ? '🏆 ' : ''}
                        {row.name}
                      </strong>
                    </span>
                  </div>
                </td>
                <td className="amount">{currencyFormatter.format(row.totalSales)}</td>
                <td>{numberFormatter.format(row.transactions)}</td>
                <td className="amount">{preciseCurrencyFormatter.format(row.averageTicket)}</td>
                <td>
                  <ChangeValue value={row.change} />
                </td>
                <td>
                  <div className="seller-progress">
                    <span style={{ width: `${row.share}%` }} />
                  </div>
                  <span className="share-label">{row.share.toFixed(1)}%</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total equipo</td>
              <td>{currencyFormatter.format(totals.totalSales)}</td>
              <td>{numberFormatter.format(totals.transactions)}</td>
              <td>{preciseCurrencyFormatter.format(totals.averageTicket)}</td>
              <td colSpan="2">100% de ventas del periodo</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export default SalesTable;
