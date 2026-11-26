import './styles/fonts.css';
import './styles/landing.css';

// Lightweight local-save check (never initializes IndexedDB prematurely on first visit)
try {
  const hasSavedEmpire =
    localStorage.getItem('kombi_empire_has_save') === '1' ||
    Boolean(localStorage.getItem('kombi_empire_save_autosave'));
  if (hasSavedEmpire) {
    const heroBtn = document.querySelector<HTMLAnchorElement>('[data-testid="hero-play-beta"]');
    if (heroBtn) {
      heroBtn.innerHTML = 'CONTINUE YOUR EMPIRE <span class="btn-arrow" aria-hidden="true">→</span>';
    }
  }
} catch {
  // Ignore private-browsing storage restrictions
}
