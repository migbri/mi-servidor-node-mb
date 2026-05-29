function PeriodFilter({ options, selectedPeriod, onChange, periodLabel }) {
  return (
    <section className="period-filter" aria-label="Filtro por periodo">
      <div className="period-actions" role="group" aria-label="Periodos rapidos">
        {options.map((option) => (
          <button
            className={option.id === selectedPeriod ? 'period-button active' : 'period-button'}
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <p className="period-label">{periodLabel}</p>
    </section>
  );
}

export default PeriodFilter;
