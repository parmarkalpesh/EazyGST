const menu = document.querySelector('.menu-button');
const contact = document.querySelector('#contact-form');
if (contact) {
  contact.addEventListener('submit', (event) => {
    event.preventDefault();
    const { visitor, business, message } = contact.elements;
    for (const field of [visitor, message]) {
      field.value = field.value.trim();
    }
    if (!contact.reportValidity()) return;
    const lines = [
      'EazyGST Billing enquiry',
      'Name: ' + visitor.value,
      business.value.trim() && 'Business: ' + business.value.trim(),
      'Message: ' + message.value
    ];
    const chat = new URL(contact.action);
    chat.searchParams.set('text', lines.filter(Boolean).join('\n'));
    window.location.assign(chat.href);
  });
  contact.hidden = false;
}
const navigation = document.querySelector('#site-nav');

if (menu && navigation) {
  const mobile = window.matchMedia('(max-width: 650px)');
  const setOpen = (open) => {
    navigation.hidden = mobile.matches && !open;
    menu.setAttribute('aria-expanded', String(open && mobile.matches));
  };
  const configureMenu = () => {
    menu.hidden = !mobile.matches;
    setOpen(false);
  };
  menu.addEventListener('click', () => setOpen(navigation.hidden));
  navigation.addEventListener('click', (event) => {
    if (mobile.matches && event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      menu.focus();
    }
  });
  mobile.addEventListener('change', configureMenu);
  configureMenu();
}

const viewer = document.querySelector('#screenshot-viewer');
if (viewer) {
  const preview = viewer.querySelector('img');
  document.querySelectorAll('[data-preview]').forEach((button) => {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      preview.src = image.currentSrc || image.src;
      preview.alt = image.alt;
      viewer.showModal();
    });
  });
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer) {
      const box = viewer.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) viewer.close();
    }
  });
}
