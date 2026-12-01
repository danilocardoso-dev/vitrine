(() => {
  const formatBrl = (cents) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((cents || 0) / 100);

  // 1. Auto-slug no cadastro da empresa
  const slugSource = document.querySelector('[data-slug-source]');
  const slugTarget = document.querySelector('[data-slug-target]');
  if (slugSource && slugTarget) {
    let userEditedSlug = slugTarget.value.trim().length > 0;
    const toSlug = (val) =>
      val
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);

    slugTarget.addEventListener('input', () => {
      userEditedSlug = slugTarget.value.trim().length > 0;
    });
    slugSource.addEventListener('input', () => {
      if (!userEditedSlug) {
        slugTarget.value = toSlug(slugSource.value);
      }
    });
  }

  // 2. Copiar link da vitrine no painel
  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text') || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        const original = btn.textContent;
        btn.textContent = 'Link copiado!';
        setTimeout(() => {
          btn.textContent = original;
        }, 1800);
      } catch (_) {}
    });
  });

  // 3. Galeria de fotos na página do produto
  const mainPhoto = document.getElementById('mainProductPhoto');
  const thumbBtns = document.querySelectorAll('[data-gallery-thumb]');
  if (mainPhoto && thumbBtns.length) {
    thumbBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-gallery-thumb');
        if (src) mainPhoto.src = src;
        thumbBtns.forEach((item) => item.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });
  }

  // 4. Preview de fotos antes do upload
  const photoInput = document.querySelector('[data-photo-input]');
  const previewContainer = document.querySelector('[data-photo-preview]');
  if (photoInput && previewContainer) {
    photoInput.addEventListener('change', () => {
      previewContainer.replaceChildren();
      const files = Array.from(photoInput.files || []).slice(0, 5);
      files.forEach((file) => {
        const item = document.createElement('div');
        item.className = 'photo-preview-item';
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt = file.name;
        const caption = document.createElement('span');
        caption.textContent = file.name.slice(0, 18);
        item.append(img, caption);
        previewContainer.appendChild(item);
      });
    });
  }

  // 5. Sacola por loja + envio de pedido no WhatsApp
  const cartRoot = document.querySelector('[data-store-cart-root]');
  if (!cartRoot) return;

  const storeSlug = cartRoot.getAttribute('data-store-slug') || 'default';
  const storeName = cartRoot.getAttribute('data-store-name') || 'Loja';
  const storeWhatsapp = (cartRoot.getAttribute('data-store-whatsapp') || '').replace(/\D+/g, '');
  const storageKey = `vitrine_cart_${storeSlug}`;

  const drawer = document.getElementById('cartDrawer');
  const itemsHost = cartRoot.querySelector('[data-cart-items]');
  const floatingBtn = cartRoot.querySelector('.floating-cart-btn');
  const customerInput = cartRoot.querySelector('[data-cart-customer]');
  const noteInput = cartRoot.querySelector('[data-cart-note]');

  const readCart = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  };

  const writeCart = (items) => {
    localStorage.setItem(storageKey, JSON.stringify(items));
    renderCart();
  };

  const openDrawer = () => {
    if (!drawer) return;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
  };

  const closeDrawer = () => {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
  };

  const renderCart = () => {
    const items = readCart();
    const totalCount = items.reduce((acc, item) => acc + item.qty, 0);
    const totalCents = items.reduce((acc, item) => acc + item.priceCents * item.qty, 0);

    cartRoot.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = String(totalCount);
    });
    cartRoot.querySelectorAll('[data-cart-total]').forEach((el) => {
      el.textContent = formatBrl(totalCents);
    });

    if (floatingBtn) {
      floatingBtn.hidden = totalCount === 0;
    }

    if (!itemsHost) return;
    itemsHost.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Sua sacola está vazia. Adicione produtos da vitrine para montar o pedido.';
      itemsHost.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cart-item';

      if (item.photo) {
        const img = document.createElement('img');
        img.className = 'cart-item-thumb';
        img.src = item.photo;
        img.alt = item.name;
        row.appendChild(img);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'cart-item-thumb';
        row.appendChild(placeholder);
      }

      const info = document.createElement('div');
      info.className = 'cart-item-info';

      const title = document.createElement('strong');
      title.textContent = item.name;

      const qtyRow = document.createElement('div');
      qtyRow.className = 'cart-qty-row';

      const sub = document.createElement('span');
      sub.className = 'small muted';
      sub.textContent = formatBrl(item.priceCents * item.qty);

      const controls = document.createElement('div');
      controls.className = 'qty-controls';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'qty-btn';
      minusBtn.textContent = '-';
      minusBtn.addEventListener('click', () => {
        const next = readCart()
          .map((x) => (x.id === item.id ? { ...x, qty: x.qty - 1 } : x))
          .filter((x) => x.qty > 0);
        writeCart(next);
      });

      const qtyText = document.createElement('span');
      qtyText.textContent = String(item.qty);

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'qty-btn';
      plusBtn.textContent = '+';
      plusBtn.addEventListener('click', () => {
        const next = readCart().map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
        writeCart(next);
      });

      controls.append(minusBtn, qtyText, plusBtn);
      qtyRow.append(sub, controls);
      info.append(title, qtyRow);
      row.appendChild(info);
      itemsHost.appendChild(row);
    });
  };

  cartRoot.querySelectorAll('[data-open-cart]').forEach((btn) => {
    btn.addEventListener('click', openDrawer);
  });
  cartRoot.querySelectorAll('[data-close-cart]').forEach((btn) => {
    btn.addEventListener('click', closeDrawer);
  });

  cartRoot.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-product-id');
      const name = btn.getAttribute('data-product-name') || 'Produto';
      const priceCents = Number(btn.getAttribute('data-product-price') || 0);
      const photo = btn.getAttribute('data-product-photo') || '';
      if (!id) return;

      const current = readCart();
      const existing = current.find((item) => item.id === id);
      if (existing) {
        existing.qty += 1;
      } else {
        current.push({ id, name, priceCents, photo, qty: 1 });
      }
      writeCart(current);

      if (btn.getAttribute('data-open-after-add') === '1') {
        openDrawer();
      } else {
        const original = btn.textContent;
        btn.textContent = 'Adicionado!';
        setTimeout(() => {
          btn.textContent = original;
        }, 1000);
      }
    });
  });

  const sendBtn = cartRoot.querySelector('[data-send-whatsapp]');
  if (sendBtn) {
    sendBtn.addEventListener('click', () => {
      const items = readCart();
      if (!items.length) {
        alert('Adicione pelo menos um produto na sacola antes de enviar.');
        return;
      }
      if (!storeWhatsapp) {
        alert('Esta loja ainda não configurou um número de WhatsApp válido.');
        return;
      }

      const lines = [
        `Olá, *${storeName}*! Gostaria de fazer um pedido pela vitrine:`,
        '',
        '*Itens:*',
      ];
      let totalCents = 0;
      items.forEach((item) => {
        const subtotal = item.priceCents * item.qty;
        totalCents += subtotal;
        lines.push(`• ${item.qty}x ${item.name} — ${formatBrl(subtotal)}`);
      });

      lines.push('', `*Total estimado:* ${formatBrl(totalCents)}`);

      const customer = (customerInput?.value || '').trim();
      const note = (noteInput?.value || '').trim();
      if (customer) lines.push(`*Cliente:* ${customer}`);
      if (note) lines.push(`*Observação:* ${note}`);

      const url = `https://wa.me/${storeWhatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
      window.open(url, '_blank', 'noopener');
    });
  }

  renderCart();
})();
