// EchoTime Documentation Interactive Client Script

document.addEventListener('DOMContentLoaded', () => {
  // 1. Search Filter Functionality
  const searchInput = document.getElementById('docSearch');
  const sections = document.querySelectorAll('.doc-section');
  const navItems = document.querySelectorAll('.sidebar .nav-item');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const term = e.target.value.toLowerCase().trim();
      if (!term) {
        sections.forEach(s => s.style.display = 'block');
        return;
      }

      sections.forEach(s => {
        const text = s.textContent.toLowerCase();
        if (text.includes(term)) {
          s.style.display = 'block';
        } else {
          s.style.display = 'none';
        }
      });
    });
  }

  // 2. Active Sidebar Link Tracking on Scroll
  window.addEventListener('scroll', () => {
    let currentSectionId = '';
    sections.forEach(section => {
      const sectionTop = section.offsetTop - 100;
      if (window.scrollY >= sectionTop) {
        currentSectionId = section.getAttribute('id');
      }
    });

    if (currentSectionId) {
      navItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('href') === `#${currentSectionId}`) {
          item.classList.add('active');
        }
      });
    }
  });
});

// 3. Copy Code Snippet Helper
function copyCode(button) {
  const codeBlock = button.parentElement.nextElementSibling;
  const codeText = codeBlock.textContent;

  navigator.clipboard.writeText(codeText).then(() => {
    const originalText = button.textContent;
    button.textContent = 'Copied!';
    button.style.background = '#10b981';
    button.style.color = '#fff';

    setTimeout(() => {
      button.textContent = originalText;
      button.style.background = '';
      button.style.color = '';
    }, 2000);
  }).catch(err => {
    console.error('Failed to copy code:', err);
  });
}
