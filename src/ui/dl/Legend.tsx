/** The controls bar along the bottom of every menu. */
export function Legend() {
  return (
    <div className="dl-legend" aria-hidden="true">
      <span>
        <kbd>←↑→↓</kbd>Move
      </span>
      <span>
        <kbd>Enter</kbd>Select
      </span>
      <span>
        <kbd>Esc</kbd>Back
      </span>
      <span>Controllers work too</span>
    </div>
  );
}
