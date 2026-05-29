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

function ChangeBadge({ value }) {
  if (value === null) {
    return <span className="change-badge neutral">Sin datos previos</span>;
  }

  const isPositive = value >= 0;
  const arrow = isPositive ? '↑' : '↓';

  return (
    <span className={isPositive ? 'change-badge positive' : 'change-badge negative'}>
      {arrow} {Math.abs(value).toFixed(1)}% vs. mes anterior
    </span>
  );
}

function KPICards({ kpis }) {
  const progressWidth = Math.min(kpis.goalPercentage, 100);

  const cards = [
    {
      title: 'Ventas totales del mes',
      icon: '💰',
      value: currencyFormatter.format(kpis.totalSales),
      change: kpis.totalSalesChange,
    },
    {
      title: 'Número de transacciones',
      icon: '🛒',
      value: numberFormatter.format(kpis.transactions),
      change: kpis.transactionsChange,
    },
    {
      title: 'Ticket promedio',
      icon: '📊',
      value: preciseCurrencyFormatter.format(kpis.averageTicket),
      change: kpis.averageTicketChange,
    },
  ];

  return (
    <section className="kpi-grid" aria-label="Tarjetas de resumen">
      {cards.map((card) => (
        <article className="card kpi-card" key={card.title}>
          <div className="kpi-icon" aria-hidden="true">
            {card.icon}
          </div>
          <div>
            <p className="card-eyebrow">{card.title}</p>
            <strong className="kpi-value">{card.value}</strong>
            <ChangeBadge value={card.change} />
          </div>
        </article>
      ))}

      <article className="card kpi-card goal-card">
        <div className="kpi-icon" aria-hidden="true">
          🎯
        </div>
        <div>
          <p className="card-eyebrow">Meta del mes</p>
          <strong className="kpi-value">{kpis.goalPercentage.toFixed(0)}%</strong>
          <p className="goal-copy">
            de {currencyFormatter.format(kpis.goal)}
          </p>
          <div className="goal-progress" aria-label={`Progreso de meta ${kpis.goalPercentage.toFixed(0)}%`}>
            <span style={{ width: `${progressWidth}%` }} />
          </div>
        </div>
      </article>
    </section>
  );
}

export default KPICards;
