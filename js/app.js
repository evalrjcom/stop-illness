// See local for full content - pushing key update
function renderInflammationAndMeals() {
  const out = document.getElementById('inflammation-meals');
  if (!out) return;
  let html = '';
  if (typeof INFLAMMATION !== 'undefined') {
    html += '<div class="card"><h3>Foods / ingredients often linked to higher inflammation</h3><p class="muted">Educational only.</p><ul class="summary-bullets">' + INFLAMMATION.avoid.map(x => '<li>' + x + '</li>').join('') + '</ul></div>';
    html += '<div class="card"><h3>Anti-inflammatory foods to include with meals</h3><ul class="summary-bullets">' + INFLAMMATION.eatWithMeals.map(x => '<li>' + x + '</li>').join('') + '</ul></div>';
  }
  if (typeof EASY_MEALS !== 'undefined') {
    html += '<h3>Easy meals (overlap multiple conditions)</h3>';
    EASY_MEALS.forEach(m => {
      const relevant = selectedConditions.length === 0 || m.conditions.some(c => selectedConditions.includes(c));
      if (!relevant && selectedConditions.length > 0) return;
      html += '<div class="card"><h4>' + m.name + ' (' + m.time + ')</h4><p class="muted">Fits: ' + m.conditions.join(', ') + '</p><p><strong>Ingredients:</strong> ' + m.ingredients.join(', ') + '</p><ol>' + m.steps.map(s => '<li>' + s + '</li>').join('') + '</ol></div>';
    });
  }
  out.innerHTML = html || '<p class="muted">Select conditions to see tailored meals.</p>';
}
