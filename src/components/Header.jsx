function formatFullDate(date) {
  return date.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function Header({ teamName, reportDate }) {
  return (
    <header className="app-header">
      <div className="brand-block">
        <div className="brand-mark" aria-hidden="true">
          📈
        </div>
        <div>
          <h1>SalesView</h1>
          <p>{teamName}</p>
        </div>
      </div>

      <div className="header-date">
        <span>Fecha actual</span>
        <strong>{formatFullDate(reportDate)}</strong>
      </div>
    </header>
  );
}

export default Header;
