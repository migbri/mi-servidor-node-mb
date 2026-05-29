const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

function CategoryBreakdown({ rows }) {
  const leader = rows[0];

  return (
    <aside className="card category-card" aria-labelledby="category-title">
      <div className="section-heading">
        <div>
          <p className="card-eyebrow">Mix de productos</p>
          <h2 id="category-title">Ventas por categoría</h2>
        </div>
      </div>

      <div className="category-list">
        {rows.map((row) => (
          <article className="category-row" key={row.name}>
            <div className="category-meta">
              <strong>{row.name}</strong>
              <span>{currencyFormatter.format(row.amount)}</span>
            </div>
            <div className="category-track">
              <span style={{ width: `${row.percentage}%`, backgroundColor: row.color }} />
            </div>
            <p>{row.percentage.toFixed(1)}% del total</p>
          </article>
        ))}
      </div>

      {leader ? (
        <div className="leader-summary">
          Categoría líder: <strong>{leader.name}</strong> con{' '}
          <strong>{leader.percentage.toFixed(1)}%</strong>
        </div>
      ) : (
        <div className="leader-summary">No hay ventas en el periodo seleccionado.</div>
      )}
    </aside>
  );
}

export default CategoryBreakdown;
