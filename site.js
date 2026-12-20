/* Blueprintle shared conversion tracking and contact inquiry helpers.
   GoatCounter events degrade silently if the count script is blocked or late. */
(function () {
  var queue = [];
  var tries = 0;

  function send(item) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({
          path: item.path,
          title: item.title,
          event: true
        });
        return true;
      }
    } catch (err) {}
    return false;
  }

  function flush() {
    if (!queue.length) return;
    var left = [];
    for (var i = 0; i < queue.length; i++) {
      if (!send(queue[i])) left.push(queue[i]);
    }
    queue = left;
    if (queue.length && tries < 24) {
      tries += 1;
      setTimeout(flush, 250);
    }
  }

  function track(path, title) {
    try {
      var item = { path: path, title: title };
      if (!send(item)) {
        queue.push(item);
        flush();
      }
    } catch (err) {}
  }

  function hrefOf(el) {
    return ((el && el.getAttribute && el.getAttribute('href')) || '').trim();
  }

  function isWhatsApp(href) {
    var h = href.toLowerCase();
    return h.indexOf('wa.me/') !== -1 || h.indexOf('api.whatsapp.com') !== -1 || h.indexOf('whatsapp.com/') !== -1;
  }

  function isBooking(href) {
    var h = href.toLowerCase();
    return /(^|\/)booking\.html([?#]|$)/.test(h) || h === '/booking' || h.indexOf('/booking.html') !== -1;
  }

  function isLimoBiz(href) {
    return href.toLowerCase().indexOf('book.mylimobiz.com') !== -1;
  }

  document.addEventListener('click', function (e) {
    try {
      var node = e.target;
      if (!node) return;
      var link = node.closest ? node.closest('a') : null;
      if (!link) return;
      var href = hrefOf(link);
      if (!href) return;
      var lower = href.toLowerCase();
      if (lower.indexOf('tel:') === 0) track('click-phone', 'Phone click');
      else if (lower.indexOf('sms:') === 0) track('click-sms', 'SMS click');
      else if (isWhatsApp(href)) track('click-whatsapp', 'WhatsApp click');
      else if (isLimoBiz(href)) track('click-limobiz', 'LimoBiz booking click');
      else if (isBooking(href)) track('click-booking', 'Booking CTA click');
    } catch (err) {}
  }, true);

  function fieldValue(form, name) {
    var el = form.elements[name];
    var value = el && el.value ? String(el.value).trim() : '';
    if (name === 'when' && value.indexOf('T') !== -1) {
      value = value.replace('T', ' ');
    }
    return value;
  }

  function inquiryLines(form) {
    return [
      'Blueprintle inquiry',
      'Name: ' + fieldValue(form, 'name'),
      'Pickup: ' + fieldValue(form, 'pickup'),
      'Drop-off / service: ' + fieldValue(form, 'dropoff'),
      'Date & time: ' + fieldValue(form, 'when'),
      'Vehicle: ' + fieldValue(form, 'vehicle'),
      'Notes: ' + (fieldValue(form, 'notes') || '—')
    ];
  }

  function bindContactForm() {
    var form = document.getElementById('contactQuoteForm');
    if (!form) return;
    var mail = document.getElementById('contactMailFallback');
    var note = document.getElementById('contactFormNote');

    function mailtoHref() {
      var lines = inquiryLines(form);
      return 'mailto:info@blueprintle.com?subject=' +
        encodeURIComponent('Blueprintle quote request') +
        '&body=' + encodeURIComponent(lines.join('\n'));
    }

    function refreshMail() {
      if (mail) mail.setAttribute('href', mailtoHref());
    }

    form.addEventListener('input', refreshMail);
    form.addEventListener('change', refreshMail);
    refreshMail();

    if (mail) {
      mail.addEventListener('click', function () {
        refreshMail();
        track('contact-form-email', 'Contact form email fallback');
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      try {
        if (!form.reportValidity()) return;
        track('contact-form', 'Contact form submission');
        var text = inquiryLines(form).join('\n');
        var url = 'https://wa.me/15616018721?text=' + encodeURIComponent(text);
        window.open(url, '_blank', 'noopener');
        if (note) {
          note.style.display = 'block';
          note.textContent = 'WhatsApp should open with your trip details filled in. Dispatch confirms the quote from there.';
        }
      } catch (err) {
        window.location.href = mailtoHref();
      }
    });
  }

  function bindInstantQuote() {
    var form = document.getElementById('iqForm');
    if (!form) return;
    form.addEventListener('submit', function () {
      track('click-instant-quote', 'Open Instant Quote');
    });
  }

  function bindLimoBizFrame() {
    var host = document.querySelector('.ores-box');
    if (!host || typeof MutationObserver === 'undefined') return;
    var seen = false;
    var obs = new MutationObserver(function () {
      if (seen) return;
      if (host.querySelector('iframe')) {
        seen = true;
        track('click-limobiz', 'LimoBiz booking widget');
        obs.disconnect();
      }
    });
    obs.observe(host, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      bindContactForm();
      bindInstantQuote();
      bindLimoBizFrame();
    });
  } else {
    bindContactForm();
    bindInstantQuote();
    bindLimoBizFrame();
  }
})();
